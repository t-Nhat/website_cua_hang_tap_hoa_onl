import { cookies } from "next/headers";
import { finishGoogle, GOOGLE_FLOW_SECONDS, googleClient, googleCookie, signInWithGoogle, startGoogle } from "@/lib/store/google";
import { api, appOrigin, requireDependency, sameOrigin, StoreError } from "@/lib/store/http";
import { repositories } from "@/lib/store/repository";
import { cookieOptions, getCurrentAccount, writeSession } from "@/lib/store/session";

type Context = { params: Promise<{ action: string }> };

async function begin(request: Request, linkTo?: string) {
  const origin = appOrigin(request);
  const { client } = googleClient(origin);
  requireDependency(repositories.auth);
  const { token, url } = await startGoogle(client, linkTo);
  (await cookies()).set(googleCookie, token, { ...cookieOptions, maxAge: GOOGLE_FLOW_SECONDS });
  return Response.redirect(url, 303);
}

export const POST = api(async (request: Request, context: Context) => {
  if ((await context.params).action !== "link") throw new StoreError(404, "Đường dẫn không tồn tại.");
  sameOrigin(request);
  const user = await getCurrentAccount();
  if (!user) throw new StoreError(401, "Vui lòng đăng nhập.");
  const origin = appOrigin(request);
  if (user.googleSubject) return Response.redirect(new URL("/account?google=linked", origin), 303);
  try {
    return await begin(request, user.id);
  } catch {
    return Response.redirect(new URL("/account?google=unavailable", origin), 303);
  }
});

export const GET = api(async (request: Request, context: Context) => {
  const { action } = await context.params;
  const origin = appOrigin(request);
  const fail = (code: string, path = "/account/login") => Response.redirect(new URL(`${path}?google=${code}`, origin), 303);
  if (action === "start") {
    try {
      return await begin(request);
    } catch {
      return fail("unavailable");
    }
  }
  if (action !== "callback") throw new StoreError(404, "Đường dẫn không tồn tại.");
  const jar = await cookies();
  const transaction = jar.get(googleCookie)?.value;
  jar.set(googleCookie, "", { ...cookieOptions, maxAge: 0 });
  if (!transaction) return fail("invalid");

  let failurePage = "/account/login";
  try {
    const repo = requireDependency(repositories.auth);
    const { client, clientId } = googleClient(origin);
    const identity = await finishGoogle(client, clientId, transaction, new URL(request.url).searchParams);
    if (identity.linkTo) failurePage = "/account";
    const owner = identity.linkTo ? await getCurrentAccount() : null;
    const user = await signInWithGoogle(repo, identity, owner);
    await writeSession(user);
    return Response.redirect(new URL(identity.linkTo ? "/account?google=linked" : "/", origin), 303);
  } catch (error) {
    const status = error instanceof StoreError && error.status === 503 ? "unavailable"
      : error instanceof StoreError && error.code ? error.code : "invalid";
    return fail(status, failurePage);
  }
});
