import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { compare, hash } from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import type { AccountRole, Role, Viewer } from "./contracts";
import type { AccountRecord, AuthRepository } from "./repository";
import { StoreError } from "./http";

const OTP_MS = 10 * 60 * 1000;
const RESEND_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;
export const SESSION_SECONDS = 8 * 60 * 60;

export function authSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new StoreError(503, "Dịch vụ xác thực chưa được cấu hình.");
  }
  return new TextEncoder().encode(secret);
}

export function publicViewer(record: AccountRecord): Viewer {
  return { id: record.id, name: record.name, email: record.email, role: record.role };
}

export function roleAllowed(viewer: Viewer | null, allowed: readonly Role[]) {
  return allowed.includes(viewer?.role ?? "Guest");
}

export function canSignIn(account: AccountRecord | null): account is AccountRecord {
  return !!account?.verified && !account.locked && ["Member", "Staff", "Admin"].includes(account.role);
}

export async function createSession(user: AccountRecord, secret: Uint8Array) {
  return new SignJWT({ version: user.authVersion }).setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id).setAudience("store-session").setIssuedAt()
    .setExpirationTime(`${SESSION_SECONDS}s`).sign(secret);
}

export async function getSessionUser(token: string, repo: Pick<AuthRepository, "findById">, secret: Uint8Array) {
  let id: string | undefined;
  let version: unknown;
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: ["HS256"], audience: "store-session" });
    id = payload.sub;
    version = payload.version;
  } catch {
    return null;
  }
  if (!id || typeof version !== "number") return null;
  const user = await repo.findById(id);
  return canSignIn(user) && user.authVersion === version ? user : null;
}

function digest(secret: Uint8Array, purpose: string, value: string) {
  return createHmac("sha256", secret).update(purpose).update("\0").update(value).digest("hex");
}

async function limit(repo: Pick<AuthRepository, "takeAttempt">, key: string, count: number, windowMs: number) {
  if (!await repo.takeAttempt(key, count, windowMs)) throw new StoreError(429, "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.");
}

export function createAuthService(
  repo: Pick<AuthRepository, "findByEmail" | "takeAttempt" | "createRegistration" | "findRegistration"
    | "failRegistrationAttempt" | "replaceRegistrationCode" | "confirmRegistration">,
  secret: Uint8Array,
  sendCode: (email: string, code: string) => Promise<unknown>,
  now = Date.now,
) {
  function otp(id: string, previousHash?: string) {
    let code: string;
    let otpHash: string;
    do {
      code = String(randomInt(0, 1_000_000)).padStart(6, "0");
      otpHash = digest(secret, `otp:${id}`, code);
    } while (otpHash === previousHash);
    return { code, otpHash };
  }

  return {
    async register(input: { email: string; name: string; phone: string; password: string }) {
      await limit(repo, digest(secret, "register", input.email), 4, 30 * 60 * 1000);
      if (await repo.findByEmail(input.email)) {
        throw new StoreError(409, "Email đã có tài khoản. Vui lòng đăng nhập.");
      }
      const id = randomBytes(32).toString("base64url");
      const { code, otpHash } = otp(id);
      const passwordHash = await hash(input.password, 12);
      const createdAt = now();
      await repo.createRegistration({
        id, email: input.email, name: input.name, phone: input.phone, passwordHash, otpHash,
        expiresAt: createdAt + OTP_MS, lastSentAt: createdAt, attempts: 0,
      });
      await sendCode(input.email, code);
      return { challengeId: id };
    },

    async verify(id: string, code: string) {
      const challenge = await repo.findRegistration(id);
      const time = now();
      if (!challenge || challenge.expiresAt <= time || challenge.attempts >= MAX_ATTEMPTS) {
        throw new StoreError(400, "Mã đã hết hạn hoặc đã vượt số lần thử. Vui lòng gửi lại mã.");
      }
      const expected = Buffer.from(challenge.otpHash, "hex");
      const actual = Buffer.from(digest(secret, `otp:${id}`, code), "hex");
      if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
        await repo.failRegistrationAttempt(id, challenge.otpHash, time, MAX_ATTEMPTS);
        throw new StoreError(400, "Mã xác thực không đúng.");
      }
      if (!await repo.confirmRegistration(id, challenge.otpHash, time, MAX_ATTEMPTS)) {
        throw new StoreError(409, "Mã đã được sử dụng hoặc tài khoản đã tồn tại.");
      }
    },

    async resend(id: string) {
      const challenge = await repo.findRegistration(id);
      if (!challenge) throw new StoreError(404, "Phiên xác thực đã kết thúc. Vui lòng đăng ký lại.");
      if (await repo.findByEmail(challenge.email)) throw new StoreError(409, "Email đã có tài khoản. Vui lòng đăng nhập.");
      const time = now();
      if (time - challenge.lastSentAt < RESEND_MS) throw new StoreError(429, "Vui lòng đợi ít nhất 60 giây trước khi gửi lại mã.");
      await limit(repo, digest(secret, "register", challenge.email), 4, 30 * 60 * 1000);
      const { code, otpHash } = otp(id, challenge.otpHash);
      if (!await repo.replaceRegistrationCode(id, challenge.otpHash, { otpHash, expiresAt: time + OTP_MS, lastSentAt: time })) {
        throw new StoreError(409, "Phiên xác thực đã thay đổi. Vui lòng thử lại.");
      }
      await sendCode(challenge.email, code);
    },

    async login(email: string, password: string) {
      await limit(repo, digest(secret, "login", email), 10, 15 * 60 * 1000);
      const user = await repo.findByEmail(email);
      if (!user?.passwordHash || !await compare(password, user.passwordHash)) {
        throw new StoreError(401, "Email hoặc mật khẩu không đúng.");
      }
      if (!canSignIn(user)) throw new StoreError(403, "Tài khoản chưa xác thực hoặc đã bị khóa.");
      return user;
    },
  };
}

export function assertRole(user: Viewer | null, allowed: readonly AccountRole[]) {
  if (!user) throw new StoreError(401, "Vui lòng đăng nhập.");
  if (!roleAllowed(user, allowed)) throw new StoreError(403, "Bạn không có quyền thực hiện thao tác này.");
  return user;
}
