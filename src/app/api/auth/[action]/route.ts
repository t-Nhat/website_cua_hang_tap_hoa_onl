import { authSecret, createAuthService } from "@/lib/store/auth";
import { requireMailConfig, sendVerificationEmail } from "@/lib/store/email";
import { api, json, readJson, requireDependency, sameOrigin, StoreError } from "@/lib/store/http";
import { repositories } from "@/lib/store/repository";
import { endSession, getViewer, writeSession } from "@/lib/store/session";
import { loginInput, registerInput, resendInput, verifyInput } from "@/lib/store/validation";

type Context = { params: Promise<{ action: string }> };

export const GET = api(async (_request: Request, context: Context) => {
  if ((await context.params).action !== "session") throw new StoreError(404, "Đường dẫn không tồn tại.");
  return json({ viewer: await getViewer() });
});

export const POST = api(async (request: Request, context: Context) => {
  sameOrigin(request);
  const { action } = await context.params;
  if (action === "logout") {
    await endSession();
    return json({ ok: true });
  }
  if (!["login", "register", "verify", "resend"].includes(action)) throw new StoreError(404, "Đường dẫn không tồn tại.");
  const service = createAuthService(requireDependency(repositories.auth), authSecret(), sendVerificationEmail);
  switch (action) {
    case "login": {
      const { email, password } = await readJson(request, loginInput);
      const user = await service.login(email, password);
      await writeSession(user);
      return json({ ok: true });
    }
    case "register": {
      const input = await readJson(request, registerInput);
      requireMailConfig();
      return json(await service.register(input), 202);
    }
    case "verify": {
      const { challengeId, code } = await readJson(request, verifyInput);
      await service.verify(challengeId, code);
      return json({ ok: true });
    }
    case "resend": {
      const { challengeId } = await readJson(request, resendInput);
      requireMailConfig();
      await service.resend(challengeId);
      return json({ ok: true });
    }
    default:
      throw new StoreError(404, "Đường dẫn không tồn tại.");
  }
});
