import assert from "node:assert/strict";
import { test } from "node:test";
import { OAuth2Client } from "google-auth-library";
import { assertRole, createAuthService, createSession, getSessionUser, roleAllowed } from "../src/lib/store/auth";
import { formatOrderEmail } from "../src/lib/store/email";
import { storeRequest } from "../src/lib/store/client";
import { finishGoogle, signInWithGoogle, startGoogle } from "../src/lib/store/google";
import { readJson, StoreError } from "../src/lib/store/http";
import type { AccountRecord, AuthRepository, Registration } from "../src/lib/store/repository";
import { addressInput, bannerInput, pageKey, registerInput } from "../src/lib/store/validation";

type RegistrationRepository = Pick<AuthRepository, "findByEmail" | "takeAttempt" | "createRegistration" | "findRegistration"
  | "failRegistrationAttempt" | "replaceRegistrationCode" | "confirmRegistration">;

const secret = new TextEncoder().encode("secret only used within automatic tests");
const input = { email: "member@example.test", name: "Nguyễn An", phone: "0900000000", password: "test password" };
const account = (overrides: Partial<AccountRecord> = {}): AccountRecord => ({
  id: "member", email: input.email, name: input.name, role: "Member", authVersion: 1,
  verified: true, locked: false, passwordHash: null, googleSubject: null, ...overrides,
});
const status = (code: number) => (error: unknown) => error instanceof StoreError && error.status === code;

function setup() {
  const registrations = new Map<string, Registration>();
  const users = new Map<string, AccountRecord>();
  const limits = new Map<string, { count: number; expiresAt: number }>();
  const outbox: { email: string; code: string }[] = [];
  let clock = 0;
  const repo: RegistrationRepository = {
    async findByEmail(email) { return users.get(email) ?? null; },
    async takeAttempt(key, limit, windowMs) {
      const current = limits.get(key);
      const bucket = current && current.expiresAt > clock ? current : { count: 0, expiresAt: clock + windowMs };
      bucket.count++;
      limits.set(key, bucket);
      return bucket.count <= limit;
    },
    async createRegistration(registration) { registrations.set(registration.id, { ...registration }); },
    async findRegistration(id) {
      const registration = registrations.get(id);
      return registration ? { ...registration } : null;
    },
    async failRegistrationAttempt(id, otpHash, now, maxAttempts) {
      const registration = registrations.get(id);
      if (registration?.otpHash === otpHash && now < registration.expiresAt && registration.attempts < maxAttempts) registration.attempts++;
    },
    async replaceRegistrationCode(id, previousHash, next) {
      const registration = registrations.get(id);
      if (registration?.otpHash !== previousHash) return false;
      Object.assign(registration, next, { attempts: 0 });
      return true;
    },
    async confirmRegistration(id, otpHash, now, maxAttempts) {
      const registration = registrations.get(id);
      if (registration?.otpHash !== otpHash || now >= registration.expiresAt
        || registration.attempts >= maxAttempts || users.has(registration.email)) return false;
      registrations.delete(id);
      users.set(registration.email, account({ email: registration.email, name: registration.name, passwordHash: registration.passwordHash }));
      return true;
    },
  };
  const service = createAuthService(repo, secret, async (email, code) => outbox.push({ email, code }), () => clock);
  return { service, outbox, registrations, users, advance: (ms: number) => { clock += ms; } };
}

test("registration binds one-time OTP to bcrypt credentials and blocks login before verification", async () => {
  const { service, outbox, registrations } = setup();
  const { challengeId } = await service.register(input);
  const [{ code, email }] = outbox;
  assert.equal(email, input.email);
  assert.match(code, /^\d{6}$/);
  const record = registrations.get(challengeId);
  assert.match(record?.passwordHash ?? "", /^\$2[aby]\$12\$/);
  assert.notEqual(record?.otpHash, code);
  await assert.rejects(service.login(input.email, input.password), status(401));
  const attempts = await Promise.allSettled([service.verify(challengeId, code), service.verify(challengeId, code)]);
  assert.equal(attempts.filter(({ status }) => status === "fulfilled").length, 1);
  await assert.rejects(service.verify(challengeId, code), status(400));
  await assert.rejects(service.login(input.email, "sai mật khẩu"), status(401));
  assert.equal((await service.login(input.email, input.password)).role, "Member");
  await assert.rejects(service.register(input), status(409));
});

test("OTP respects attempts, expiry and cooldown, and resend rejects the old code", async () => {
  const { service, outbox, advance, registrations } = setup();
  const { challengeId } = await service.register(input);
  const original = outbox[0].code;
  const wrongCode = original === "000000" ? "000001" : "000000";
  await assert.rejects(service.resend(challengeId), status(429));
  for (let i = 0; i < 5; i++) await assert.rejects(service.verify(challengeId, wrongCode), /không đúng/i);
  assert.equal(registrations.get(challengeId)?.attempts, 5);
  await assert.rejects(service.verify(challengeId, original), /vượt số lần/i);
  advance(10 * 60 * 1000);
  await service.resend(challengeId);
  assert.notEqual(outbox[1].code, original);
  await assert.rejects(service.verify(challengeId, original), /không đúng/i);
  advance(10 * 60 * 1000);
  await assert.rejects(service.verify(challengeId, outbox[1].code), /hết hạn/i);
  await service.resend(challengeId);
  await service.verify(challengeId, outbox[2].code);
});

test("throttles repeated password attempts and rejects credentials for locked accounts", async () => {
  const { service, outbox, users } = setup();
  const { challengeId } = await service.register(input);
  await service.verify(challengeId, outbox[0].code);
  const user = users.get(input.email)!;
  user.locked = true;
  await assert.rejects(service.login(input.email, input.password), status(403));
  for (let i = 0; i < 10; i++) await assert.rejects(service.login("spam@example.test", "invalid"), status(401));
  await assert.rejects(service.login("spam@example.test", "invalid"), status(429));
});

test("sessions use the current role and are invalidated by lock and version changes", async () => {
  const user = account();
  const repo = { findById: async (id: string) => id === user.id ? user : null };
  const token = await createSession(user, secret);
  assert.equal((await getSessionUser(token, repo, secret))?.role, "Member");
  user.role = "Staff";
  assert.equal((await getSessionUser(token, repo, secret))?.role, "Staff");
  user.locked = true;
  assert.equal(await getSessionUser(token, repo, secret), null);
  user.locked = false;
  user.authVersion++;
  assert.equal(await getSessionUser(token, repo, secret), null);
  assert.equal(await getSessionUser(token + "x", repo, secret), null);
});

test("role guards deny Guest, Member and Staff on Admin operations", () => {
  assert.equal(roleAllowed(null, ["Guest"]), true);
  assert.throws(() => assertRole(null, ["Admin"]), status(401));
  for (const role of ["Member", "Staff"] as const) assert.throws(() => assertRole(account({ role }), ["Admin"]), status(403));
  assert.equal(assertRole(account({ role: "Admin" }), ["Admin"]).role, "Admin");
});

test("Google authorization checks state, PKCE verifier, nonce and verified email", async (t) => {
  const saved = process.env.AUTH_SECRET;
  process.env.AUTH_SECRET = new TextDecoder().decode(secret);
  t.after(() => {
    if (saved === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = saved;
  });
  const client = new OAuth2Client("client.test", "secret", "http://localhost:3000/api/auth/google/callback");
  const { url, token } = await startGoogle(client);
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  const state = url.searchParams.get("state")!;
  const nonce = url.searchParams.get("nonce")!;
  assert.ok(state && nonce && state !== nonce);
  let nonceClaim = "invalid";
  let exchanged = false;
  Object.assign(client, {
    getToken: async ({ codeVerifier }: { codeVerifier: string }) => {
      assert.ok(codeVerifier.length >= 43);
      exchanged = true;
      return { tokens: { id_token: "test token" } };
    },
    verifyIdToken: async ({ audience }: { audience: string }) => {
      assert.equal(audience, "client.test");
      return { getPayload: () => ({ sub: "google-subject", email: "MEMBER@example.test", email_verified: true, nonce: nonceClaim }) };
    },
  });
  await assert.rejects(finishGoogle(client, "client.test", token, new URLSearchParams({ code: "code", state: "bad" })), status(400));
  assert.equal(exchanged, false);
  const params = new URLSearchParams({ code: "code", state });
  await assert.rejects(finishGoogle(client, "client.test", token, params), status(401));
  nonceClaim = nonce;
  assert.equal((await finishGoogle(client, "client.test", token, params)).email, input.email);
});

test("Google sign-in requires an authenticated owner to link a matching existing email", async () => {
  const owner = account();
  let linked: AccountRecord | null = null;
  const identity = { email: owner.email, name: owner.name, subject: "google-user", linkTo: undefined as string | undefined };
  const repo = {
    findByGoogleSubject: async () => linked,
    findByEmail: async () => owner,
    createGoogleAccount: async () => null,
    linkGoogleAccount: async (id: string, authVersion: number, subject: string) => {
      assert.equal(id, owner.id);
      assert.equal(authVersion, owner.authVersion);
      linked = { ...owner, googleSubject: subject };
      return linked;
    },
  };
  await assert.rejects(signInWithGoogle(repo, identity, null), /liên kết Google từ hồ sơ/);
  await assert.rejects(signInWithGoogle(repo, { ...identity, linkTo: owner.id }, null), status(409));
  const user = await signInWithGoogle(repo, { ...identity, linkTo: owner.id }, owner);
  assert.equal(user.googleSubject, identity.subject);
  assert.equal((await signInWithGoogle(repo, identity, null)).id, owner.id);
  user.locked = true;
  await assert.rejects(signInWithGoogle(repo, identity, null), status(409));
});

test("validates personal writes and restricts CMS links to safe storefront paths", async () => {
  const addr = { recipient: "Nguyễn An", phone: "0900000000", address: "Địa chỉ kiểm thử", isDefault: true };
  assert.deepEqual(addressInput.parse({ ...addr, userId: "foreign-user" }), addr);
  assert.equal(registerInput.safeParse({ ...input, agreed: true, password: "ấ".repeat(25) }).success, false);
  const banner = { title: "Ưu đãi", image: "/images/test.jpg", position: 1, published: true };
  assert.equal(bannerInput.safeParse({ ...banner, href: "/collections/all" }).success, true);
  assert.equal(bannerInput.safeParse({ ...banner, href: "//external.example" }).success, false);
  assert.equal(bannerInput.safeParse({ ...banner, href: "/\\external.example" }).success, false);
  assert.equal(pageKey.safeParse("gioi-thieu").success, true);
  assert.equal(pageKey.safeParse("toString").success, false);
  const request = new Request("http://localhost/api/account/addresses", {
    method: "PUT", headers: { origin: "https://another.example" }, body: JSON.stringify(addr),
  });
  await assert.rejects(() => readJson(request, addressInput), status(403));
});

test("the order email includes order code, items and total and rejects multiple SMTP recipients", () => {
  const order = { toEmail: "buyer@example.test", orderCode: "DON-123", items: [{ name: "Gạo", quantity: 2, unitPriceVnd: 25000 }], totalVnd: 50000 };
  const email = formatOrderEmail(order);
  assert.match(email.subject, /DON-123/);
  assert.match(email.text, /Gạo × 2/);
  assert.match(email.text, /50\.000/);
  assert.throws(() => formatOrderEmail({ ...order, toEmail: "buyer@example.test,other@example.test" }), status(400));
});

test("a valid empty CMS response allows the first contact settings to be created", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json(null));
  assert.equal(await storeRequest<null>("/api/admin/contact"), null);
});
