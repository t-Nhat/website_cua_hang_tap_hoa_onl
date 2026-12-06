import { api, json, readJson, requireDependency, sameOrigin, StoreError } from "@/lib/store/http";
import { repositories } from "@/lib/store/repository";
import { requireAccount } from "@/lib/store/session";
import { addressInput, favoriteInput, profileInput, viewInput } from "@/lib/store/validation";

type Context = { params: Promise<{ parts: string[] }> };

async function account(context: Context) {
  const viewer = await requireAccount();
  const [resource, id, extra] = (await context.params).parts;
  if (extra || (id && resource !== "addresses")) throw new StoreError(404, "Đường dẫn không tồn tại.");
  return { viewer, repo: requireDependency(repositories.account), resource, id };
}

export const GET = api(async (_request: Request, context: Context) => {
  const { viewer, repo, resource, id } = await account(context);
  if (id) throw new StoreError(404, "Đường dẫn không tồn tại.");
  switch (resource) {
    case "profile": return json(await repo.getProfile(viewer.id));
    case "addresses": return json(await repo.listAddresses(viewer.id));
    case "points": return json(await repo.getPointsHistory(viewer.id));
    case "activity": return json(await repo.getProductActivity(viewer.id));
    default: throw new StoreError(404, "Đường dẫn không tồn tại.");
  }
});

export const PUT = api(async (request: Request, context: Context) => {
  sameOrigin(request);
  const { viewer, repo, resource, id } = await account(context);
  switch (resource) {
    case "profile":
      return json(await repo.updateProfile(viewer.id, await readJson(request, profileInput)));
    case "addresses": {
      const address = await repo.saveAddress(viewer.id, await readJson(request, addressInput), id);
      if (!address) throw new StoreError(404, "Không tìm thấy địa chỉ.");
      return json(address, id ? 200 : 201);
    }
    case "favorites": {
      const { productId, favorite } = await readJson(request, favoriteInput);
      return json(await repo.setFavorite(viewer.id, productId, favorite));
    }
    case "recent": {
      const { productId } = await readJson(request, viewInput);
      return json(await repo.recordProductView(viewer.id, productId));
    }
    default:
      throw new StoreError(404, "Đường dẫn không tồn tại.");
  }
});

export const DELETE = api(async (request: Request, context: Context) => {
  sameOrigin(request);
  const { viewer, repo, resource, id } = await account(context);
  if (resource !== "addresses" || !id || !await repo.removeAddress(viewer.id, id)) {
    throw new StoreError(404, "Không tìm thấy địa chỉ.");
  }
  return json({ ok: true });
});
