import { getSqlPool, sql } from "@/lib/sqlserver";
import { summarizeProductBatches } from "@/lib/inventory";
import { normalizeVietnamese } from "@/lib/vietnamese";
import { BrandDTO, CategoryNodeDTO, ProductDTO } from "@/types/catalog";

const DEFAULT_PLACEHOLDER_IMAGE = "/images/product-placeholder.svg";

interface RawProductRow {
  ProductId: number;
  CategoryId: number;
  BrandId: number | null;
  ProductName: string;
  NameSearch: string;
  Slug: string;
  Unit: string;
  Price: number;
  CostPrice: number;
  StockQuantity: number;
  ThumbnailUrl: string | null;
  ShortDesc: string | null;
  Description: string | null;
  IsVisible: boolean;
  IsDeleted: boolean;
  SoldCount: number;
  CategoryName: string;
  CategorySlug: string;
  BrandName: string | null;
  BrandSlug: string | null;
}

interface RawBatchRow {
  BatchId: number;
  ProductId: number;
  BatchCode: string;
  ImportPrice: number;
  QuantityImported: number;
  QuantityRemaining: number;
  ManufactureDate: Date | null;
  ExpiryDate: Date | null;
}

interface RawFlashSaleItemRow {
  FlashSaleItemId: number;
  FlashSaleId: number;
  Title: string;
  EndTime: Date;
  ProductId: number;
  BatchId: number | null;
  SalePrice: number;
  Quantity: number;
  SoldQuantity: number;
}

function buildSku(productId: number): string {
  return `SP${String(productId).padStart(4, "0")}`;
}

export async function getCategoryTree(): Promise<CategoryNodeDTO[]> {
  const pool = await getSqlPool();
  const result = await pool.request().query(`
    SELECT
      c.CategoryId,
      c.ParentId,
      c.CategoryName,
      c.Slug,
      c.ImageUrl,
      c.SortOrder,
      COUNT(CASE WHEN p.IsVisible = 1 AND p.IsDeleted = 0 THEN 1 END) AS DirectProductCount
    FROM dbo.Categories c
    LEFT JOIN dbo.Products p ON p.CategoryId = c.CategoryId
    WHERE c.IsVisible = 1
    GROUP BY c.CategoryId, c.ParentId, c.CategoryName, c.Slug, c.ImageUrl, c.SortOrder
    ORDER BY c.SortOrder ASC, c.CategoryId ASC
  `);

  const rows = result.recordset as Array<{
    CategoryId: number;
    ParentId: number | null;
    CategoryName: string;
    Slug: string;
    ImageUrl: string | null;
    DirectProductCount: number;
  }>;

  const childrenMap = new Map<
    number,
    Array<{
      id: string;
      categoryId: number;
      name: string;
      slug: string;
      productCount: number;
    }>
  >();

  for (const r of rows) {
    if (r.ParentId !== null) {
      const list = childrenMap.get(r.ParentId) ?? [];
      list.push({
        id: String(r.CategoryId),
        categoryId: r.CategoryId,
        name: r.CategoryName,
        slug: r.Slug,
        productCount: Number(r.DirectProductCount) || 0,
      });
      childrenMap.set(r.ParentId, list);
    }
  }

  return rows
    .filter((r) => r.ParentId === null)
    .map((parent) => {
      const children = childrenMap.get(parent.CategoryId) ?? [];
      const childSum = children.reduce((acc, c) => acc + c.productCount, 0);
      return {
        id: String(parent.CategoryId),
        categoryId: parent.CategoryId,
        name: parent.CategoryName,
        slug: parent.Slug,
        image: parent.ImageUrl,
        parentId: parent.ParentId,
        productCount: (Number(parent.DirectProductCount) || 0) + childSum,
        children,
      };
    });
}

export async function getBrandsList(): Promise<BrandDTO[]> {
  const pool = await getSqlPool();
  const result = await pool.request().query(`
    SELECT
      b.BrandId,
      b.BrandName,
      b.Slug,
      b.LogoUrl,
      b.IsFeatured,
      COUNT(CASE WHEN p.IsVisible = 1 AND p.IsDeleted = 0 THEN 1 END) AS ProductCount
    FROM dbo.Brands b
    LEFT JOIN dbo.Products p ON p.BrandId = b.BrandId
    WHERE b.IsVisible = 1
    GROUP BY b.BrandId, b.BrandName, b.Slug, b.LogoUrl, b.IsFeatured
    ORDER BY b.IsFeatured DESC, b.BrandId ASC
  `);

  return result.recordset.map((b) => ({
    id: String(b.BrandId),
    brandId: Number(b.BrandId),
    name: b.BrandName,
    slug: b.Slug,
    logo: b.LogoUrl,
    isFeatured: Boolean(b.IsFeatured),
    productCount: Number(b.ProductCount) || 0,
  }));
}

export interface ProductQueryParams {
  q?: string;
  category?: string;
  brand?: string;
  priceRange?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: string;
  flashSaleOnly?: boolean;
  includeHidden?: boolean;
  page?: number;
  limit?: number;
}

async function fetchHydratedProducts(
  productWhereClause = "p.IsDeleted = 0 AND p.IsVisible = 1",
  requestConfigurator?: (req: ReturnType<Awaited<ReturnType<typeof getSqlPool>>["request"]>) => void
): Promise<ProductDTO[]> {
  const pool = await getSqlPool();
  const req = pool.request();
  if (requestConfigurator) requestConfigurator(req);

  const productsResult = await req.query(`
    SELECT
      p.ProductId, p.CategoryId, p.BrandId, p.ProductName, p.NameSearch, p.Slug,
      p.Unit, CAST(p.Price AS FLOAT) AS Price, CAST(p.CostPrice AS FLOAT) AS CostPrice,
      p.StockQuantity, p.ThumbnailUrl, p.ShortDesc, p.Description,
      p.IsVisible, p.IsDeleted, p.SoldCount,
      c.CategoryName, c.Slug AS CategorySlug,
      b.BrandName, b.Slug AS BrandSlug
    FROM dbo.Products p
    JOIN dbo.Categories c ON c.CategoryId = p.CategoryId
    LEFT JOIN dbo.Brands b ON b.BrandId = p.BrandId
    WHERE ${productWhereClause}
    ORDER BY p.SoldCount DESC, p.ProductId ASC
  `);

  const rows = productsResult.recordset as RawProductRow[];
  if (rows.length === 0) return [];

  const [batchesRes, imagesRes, flashRes] = await Promise.all([
    pool.request().query(`
      SELECT
        BatchId, ProductId, BatchCode,
        CAST(ImportPrice AS FLOAT) AS ImportPrice,
        QuantityImported, QuantityRemaining,
        ManufactureDate, ExpiryDate
      FROM dbo.ProductBatches
      ORDER BY ExpiryDate ASC, BatchId ASC
    `),
    pool.request().query(`
      SELECT ProductId, ImageUrl
      FROM dbo.ProductImages
      ORDER BY SortOrder ASC, ImageId ASC
    `),
    pool.request().query(`
      SELECT
        fi.FlashSaleItemId, fi.FlashSaleId, fs.Title, fs.EndTime,
        fi.ProductId, fi.BatchId,
        CAST(fi.SalePrice AS FLOAT) AS SalePrice,
        fi.Quantity, fi.SoldQuantity
      FROM dbo.FlashSaleItems fi
      JOIN dbo.FlashSales fs ON fs.FlashSaleId = fi.FlashSaleId
      WHERE fs.IsActive = 1
        AND SYSDATETIME() BETWEEN fs.StartTime AND fs.EndTime
    `),
  ]);

  const batchesByProduct = new Map<number, RawBatchRow[]>();
  for (const batch of batchesRes.recordset as RawBatchRow[]) {
    const list = batchesByProduct.get(batch.ProductId) ?? [];
    list.push(batch);
    batchesByProduct.set(batch.ProductId, list);
  }

  const imagesByProduct = new Map<number, string[]>();
  for (const img of imagesRes.recordset as Array<{ ProductId: number; ImageUrl: string }>) {
    const list = imagesByProduct.get(img.ProductId) ?? [];
    list.push(img.ImageUrl);
    imagesByProduct.set(img.ProductId, list);
  }

  const flashByProduct = new Map<number, RawFlashSaleItemRow>();
  for (const item of flashRes.recordset as RawFlashSaleItemRow[]) {
    if (!flashByProduct.has(item.ProductId)) {
      flashByProduct.set(item.ProductId, item);
    }
  }

  const now = new Date();
  return rows.map((row) => {
    const productBatches = batchesByProduct.get(row.ProductId) ?? [];
    const batchSummary = summarizeProductBatches(productBatches, now);
    const activeFlash = flashByProduct.get(row.ProductId) ?? null;

    const basePrice = Number(row.Price);
    const effectivePrice = activeFlash ? Number(activeFlash.SalePrice) : basePrice;
    const originalPrice = activeFlash ? basePrice : null;
    const discountPercent =
      activeFlash && basePrice > effectivePrice
        ? Math.round(((basePrice - effectivePrice) / basePrice) * 100)
        : 0;

    const mainImage = row.ThumbnailUrl || DEFAULT_PLACEHOLDER_IMAGE;
    const gallery = imagesByProduct.get(row.ProductId);
    const images = gallery && gallery.length > 0 ? gallery : [mainImage];

    const sellableStock =
      productBatches.length > 0 ? batchSummary.sellableStock : Number(row.StockQuantity);

    return {
      id: String(row.ProductId),
      productId: row.ProductId,
      sku: buildSku(row.ProductId),
      name: row.ProductName,
      slug: row.Slug,
      shortDescription: row.ShortDesc,
      description: row.Description,
      unit: row.Unit,
      price: effectivePrice,
      costPrice: Number(row.CostPrice),
      originalPrice,
      discountPercent,
      image: mainImage,
      images,
      soldCount: activeFlash ? Number(activeFlash.SoldQuantity) : Number(row.SoldCount),
      stockQuantity: Number(row.StockQuantity),
      sellableStock,
      totalStock: activeFlash ? Number(activeFlash.Quantity) : sellableStock,
      nearExpiryStock: batchSummary.nearExpiryStock,
      expiredStock: batchSummary.expiredStock,
      isVisible: Boolean(row.IsVisible),
      categoryId: row.CategoryId,
      category: row.CategoryName,
      categorySlug: row.CategorySlug,
      brandId: row.BrandId,
      brand: row.BrandName,
      brandSlug: row.BrandSlug,
      nextFefoBatch: batchSummary.nextFefoBatch,
      isFlashSale: Boolean(activeFlash),
      flashSale: activeFlash
        ? {
            flashSaleId: activeFlash.FlashSaleId,
            flashSaleItemId: activeFlash.FlashSaleItemId,
            campaignTitle: activeFlash.Title,
            salePrice: Number(activeFlash.SalePrice),
            originalPrice: basePrice,
            discountPercent,
            stockLimit: Number(activeFlash.Quantity),
            soldCount: Number(activeFlash.SoldQuantity),
            endTime: new Date(activeFlash.EndTime).toISOString(),
            batchId: activeFlash.BatchId,
          }
        : null,
    };
  });
}

export async function queryProducts(params: ProductQueryParams = {}) {
  const pool = await getSqlPool();

  let categoryIdsFilter: Set<number> | null = null;
  if (params.category && params.category !== "all") {
    const allCatsRes = await pool
      .request()
      .query("SELECT CategoryId, ParentId, CategoryName, Slug FROM dbo.Categories");
    const allCats = allCatsRes.recordset as Array<{
      CategoryId: number;
      ParentId: number | null;
      CategoryName: string;
      Slug: string;
    }>;

    const normParam = normalizeVietnamese(params.category);
    const matched = allCats.find(
      (c) =>
        c.Slug === params.category ||
        String(c.CategoryId) === params.category ||
        normalizeVietnamese(c.CategoryName) === normParam
    );

    if (!matched) {
      return {
        items: [],
        pagination: { total: 0, page: 1, limit: params.limit ?? 50, totalPages: 1 },
      };
    }

    // Collect parent + all descendants
    const ids = new Set<number>([matched.CategoryId]);
    let added = true;
    while (added) {
      added = false;
      for (const c of allCats) {
        if (c.ParentId !== null && ids.has(c.ParentId) && !ids.has(c.CategoryId)) {
          ids.add(c.CategoryId);
          added = true;
        }
      }
    }
    categoryIdsFilter = ids;
  }

  const whereClause = params.includeHidden
    ? "p.IsDeleted = 0"
    : "p.IsDeleted = 0 AND p.IsVisible = 1";

  let items = await fetchHydratedProducts(whereClause);

  if (categoryIdsFilter) {
    items = items.filter((item) => categoryIdsFilter!.has(item.categoryId));
  }

  if (params.brand && params.brand !== "all") {
    const brandNorm = normalizeVietnamese(params.brand);
    items = items.filter(
      (item) =>
        item.brandSlug === params.brand ||
        String(item.brandId ?? "") === params.brand ||
        (item.brand ? normalizeVietnamese(item.brand) === brandNorm : false)
    );
  }

  if (params.q && params.q.trim()) {
    const qNorm = normalizeVietnamese(params.q);
    items = items.filter((item) => {
      const haystack = normalizeVietnamese(
        [
          item.name,
          item.sku,
          item.category,
          item.brand ?? "",
          item.shortDescription ?? "",
        ].join(" ")
      );
      return haystack.includes(qNorm);
    });
  }

  if (params.flashSaleOnly) {
    items = items.filter((item) => item.isFlashSale);
  }

  if (params.priceRange && params.priceRange !== "all") {
    if (params.priceRange === "under-50k") {
      items = items.filter((p) => p.price < 50000);
    } else if (params.priceRange === "50k-100k") {
      items = items.filter((p) => p.price >= 50000 && p.price <= 100000);
    } else if (params.priceRange === "100k-200k") {
      items = items.filter((p) => p.price >= 100000 && p.price <= 200000);
    } else if (params.priceRange === "over-200k") {
      items = items.filter((p) => p.price > 200000);
    }
  }

  if (typeof params.minPrice === "number") {
    items = items.filter((p) => p.price >= params.minPrice!);
  }
  if (typeof params.maxPrice === "number") {
    items = items.filter((p) => p.price <= params.maxPrice!);
  }

  switch (params.sort) {
    case "price-asc":
      items.sort((a, b) => a.price - b.price);
      break;
    case "price-desc":
      items.sort((a, b) => b.price - a.price);
      break;
    case "name-asc":
      items.sort((a, b) => a.name.localeCompare(b.name, "vi"));
      break;
    case "name-desc":
      items.sort((a, b) => b.name.localeCompare(a.name, "vi"));
      break;
    case "best-seller":
      items.sort((a, b) => b.soldCount - a.soldCount);
      break;
    default:
      break;
  }

  const total = items.length;
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.max(1, Math.min(100, params.limit ?? 50));
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const start = (page - 1) * limit;

  return {
    items: items.slice(start, start + limit),
    pagination: { total, page, limit, totalPages },
  };
}

export async function getProductBySlugOrId(slugOrId: string) {
  const numericId = /^\d+$/.test(slugOrId)
    ? Number(slugOrId)
    : /^SP(\d+)$/i.test(slugOrId)
    ? Number(slugOrId.replace(/^SP/i, ""))
    : null;

  const matched = await fetchHydratedProducts(
    numericId !== null
      ? "p.IsDeleted = 0 AND (p.Slug = @slug OR p.ProductId = @pid)"
      : "p.IsDeleted = 0 AND p.Slug = @slug",
    (req) => {
      req.input("slug", sql.VarChar(220), slugOrId);
      if (numericId !== null) {
        req.input("pid", sql.Int, numericId);
      }
    }
  );

  const product = matched[0];
  if (!product) return null;

  const relatedAll = await fetchHydratedProducts(
    "p.IsDeleted = 0 AND p.IsVisible = 1 AND p.CategoryId = @cid AND p.ProductId <> @pid",
    (req) => {
      req.input("cid", sql.Int, product.categoryId);
      req.input("pid", sql.Int, product.productId);
    }
  );

  return {
    product,
    relatedProducts: relatedAll.slice(0, 5),
  };
}

export async function autocompleteUsingSp(keyword: string, top = 6) {
  const pool = await getSqlPool();
  const req = pool.request();
  req.input("Keyword", sql.NVarChar(200), keyword);
  req.input("Top", sql.Int, top);

  const spResult = await req.execute("dbo.sp_SearchProducts");
  const matchedIds = new Set<number>(
    (spResult.recordset as Array<{ ProductId: number }>).map((r) => r.ProductId)
  );

  if (matchedIds.size === 0) return [];

  const all = await fetchHydratedProducts("p.IsDeleted = 0 AND p.IsVisible = 1");
  const byId = new Map(all.map((item) => [item.productId, item]));
  return (spResult.recordset as Array<{ ProductId: number }>)
    .map((r) => byId.get(r.ProductId))
    .filter((item): item is ProductDTO => Boolean(item));
}
