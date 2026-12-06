import { randomBytes } from "node:crypto";
import { OAuth2Client, CodeChallengeMethod } from "google-auth-library";
import { jwtVerify, SignJWT } from "jose";
import { authSecret, canSignIn } from "./auth";
import { requireDependency, StoreError } from "./http";
import type { AccountRecord, AuthRepository } from "./repository";
import { email as emailSchema } from "./validation";

export const googleCookie = "nhungoc_google";
export const GOOGLE_FLOW_SECONDS = 600;
const audience = "store-google-flow";

export function googleClient(origin: string) {
  const clientId = requireDependency(process.env.GOOGLE_CLIENT_ID, "Đăng nhập Google chưa được cấu hình.");
  const clientSecret = requireDependency(process.env.GOOGLE_CLIENT_SECRET, "Đăng nhập Google chưa được cấu hình.");
  return { client: new OAuth2Client(clientId, clientSecret, `${origin}/api/auth/google/callback`), clientId };
}

export async function startGoogle(client: OAuth2Client, linkTo?: string) {
  const { codeVerifier, codeChallenge } = await client.generateCodeVerifierAsync();
  const state = randomBytes(32).toString("base64url");
  const nonce = randomBytes(32).toString("base64url");
  const token = await new SignJWT({ state, nonce, codeVerifier, linkTo })
    .setProtectedHeader({ alg: "HS256" }).setAudience(audience).setExpirationTime(`${GOOGLE_FLOW_SECONDS}s`).sign(authSecret());
  const url = new URL(client.generateAuthUrl({
    scope: ["openid", "email", "profile"], state, code_challenge: codeChallenge, code_challenge_method: CodeChallengeMethod.S256,
    prompt: "select_account",
  }));
  url.searchParams.set("nonce", nonce);
  return { token, url };
}

export async function finishGoogle(client: OAuth2Client, clientId: string, token: string, params: URLSearchParams) {
  const { payload } = await jwtVerify(token, authSecret(), { algorithms: ["HS256"], audience });
  const code = params.get("code");
  if (!code || params.get("error") || payload.state !== params.get("state")
    || typeof payload.codeVerifier !== "string" || typeof payload.nonce !== "string") {
    throw new StoreError(400, "Phiên đăng nhập Google không hợp lệ hoặc đã hết hạn.");
  }
  const { tokens } = await client.getToken({ code, codeVerifier: payload.codeVerifier });
  if (!tokens.id_token) throw new StoreError(401, "Google chưa xác minh được danh tính.");
  const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: clientId });
  const identity = ticket.getPayload();
  const email = emailSchema.safeParse(identity?.email);
  if (!identity?.sub || !identity.email_verified || !email.success
    || (identity as typeof identity & { nonce?: string }).nonce !== payload.nonce) {
    throw new StoreError(401, "Google chưa xác minh được danh tính.");
  }
  return {
    subject: identity.sub,
    email: email.data,
    name: identity.name?.trim().slice(0, 100) || email.data.split("@")[0].slice(0, 100),
    linkTo: typeof payload.linkTo === "string" ? payload.linkTo : undefined,
  };
}

export async function signInWithGoogle(
  repo: Pick<AuthRepository, "findByEmail" | "findByGoogleSubject" | "createGoogleAccount" | "linkGoogleAccount">,
  identity: Awaited<ReturnType<typeof finishGoogle>>,
  owner: AccountRecord | null,
) {
  const linked = await repo.findByGoogleSubject(identity.subject);
  const conflict = () => new StoreError(409, "Không thể liên kết hoặc đăng nhập tài khoản Google.", "conflict");
  if (identity.linkTo) {
    if (!canSignIn(owner) || owner.id !== identity.linkTo || owner.email !== identity.email
      || (linked && linked.id !== owner.id) || (owner.googleSubject && owner.googleSubject !== identity.subject)) {
      throw conflict();
    }
    const user = linked ?? await repo.linkGoogleAccount(owner.id, owner.authVersion, identity.subject);
    if (!canSignIn(user)) throw conflict();
    return user;
  }
  if (!linked && await repo.findByEmail(identity.email)) {
    throw new StoreError(409, "Vui lòng đăng nhập và liên kết Google từ hồ sơ.", "link_required");
  }
  const user = linked ?? await repo.createGoogleAccount({ email: identity.email, name: identity.name, subject: identity.subject });
  if (!canSignIn(user)) throw conflict();
  return user;
}
