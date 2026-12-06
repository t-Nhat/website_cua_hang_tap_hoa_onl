import { api, json, readJson, requireDependency, StoreError } from "@/lib/store/http";
import { repositories } from "@/lib/store/repository";
import { contactInput } from "@/lib/store/validation";

export const GET = api(async () => {
  const content = await requireDependency(repositories.content).getPublicContent();
  return json({
    ...content,
    banners: content.banners.filter(({ published }) => published).sort((a, b) => a.position - b.position),
    articles: content.articles.filter(({ published }) => published).sort((a, b) => b.date.localeCompare(a.date)),
  });
});

export const POST = api(async (request: Request) => {
  const input = await readJson(request, contactInput);
  const content = requireDependency(repositories.content);
  if (await content.submitContact(input) === "rate_limited") {
    throw new StoreError(429, "Bạn đã gửi quá nhiều tin nhắn. Vui lòng thử lại sau.");
  }
  return json({ ok: true }, 201);
});
