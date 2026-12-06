import { api, json, readJson, requireDependency, sameOrigin, StoreError } from "@/lib/store/http";
import { repositories } from "@/lib/store/repository";
import { requireRole } from "@/lib/store/session";
import { articleInput, bannerInput, contactInfoInput, pageInput, pageKey, userUpdate } from "@/lib/store/validation";

type Context = { params: Promise<{ parts: string[] }> };
const notFound = () => new StoreError(404, "Không tìm thấy nội dung.");

async function adminParts(context: Context) {
  await requireRole("Admin");
  const [resource, id, extra] = (await context.params).parts;
  if (extra) throw notFound();
  return { resource, id };
}

export const GET = api(async (request: Request, context: Context) => {
  const { resource, id } = await adminParts(context);
  if (id) throw notFound();
  if (resource === "users") {
    const query = new URL(request.url).searchParams.get("q")?.trim().slice(0, 100) ?? "";
    const users = await requireDependency(repositories.auth).listManagedUsers(query);
    return json(users.filter(({ role }) => role === "Member" || role === "Staff")
      .map(({ id, name, email, role, locked }) => ({ id, name, email, role, locked })));
  }
  const content = requireDependency(repositories.content);
  switch (resource) {
    case "banners": return json(await content.listBanners());
    case "articles": return json(await content.listArticles());
    case "pages": return json((await content.getPublicContent()).pages);
    case "contact": return json((await content.getPublicContent()).contact);
    case "messages": return json(await content.listContactMessages());
    default: throw notFound();
  }
});

export const PUT = api(async (request: Request, context: Context) => {
  sameOrigin(request);
  const { resource, id } = await adminParts(context);
  if (resource === "users") {
    if (!id) throw notFound();
    const auth = requireDependency(repositories.auth);
    const account = await auth.updateManagedUser(id, await readJson(request, userUpdate));
    if (!account) throw notFound();
    const { name, email, role, locked } = account;
    return json({ id: account.id, name, email, role, locked });
  }
  const content = requireDependency(repositories.content);
  switch (resource) {
    case "banners": {
      const banner = await content.saveBanner(await readJson(request, bannerInput), id);
      if (!banner) throw notFound();
      return json(banner, id ? 200 : 201);
    }
    case "articles": {
      const article = await content.saveArticle(await readJson(request, articleInput), id);
      if (!article) throw notFound();
      return json(article, id ? 200 : 201);
    }
    case "pages": {
      const key = pageKey.safeParse(id);
      if (!key.success) throw notFound();
      return json(await content.savePage(key.data, await readJson(request, pageInput)));
    }
    case "contact":
      if (id) throw notFound();
      return json(await content.saveContact(await readJson(request, contactInfoInput)));
    default:
      throw notFound();
  }
});

export const DELETE = api(async (request: Request, context: Context) => {
  sameOrigin(request);
  const { resource, id } = await adminParts(context);
  if (!id || (resource !== "banners" && resource !== "articles")) throw notFound();
  const content = requireDependency(repositories.content);
  const deleted = resource === "banners" ? await content.deleteBanner(id) : await content.deleteArticle(id);
  if (!deleted) throw notFound();
  return json({ ok: true });
});
