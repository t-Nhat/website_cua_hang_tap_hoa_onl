import { NextRequest, NextResponse } from "next/server";
import { getSqlPool } from "@/lib/sqlserver";
import { normalizeVietnamese } from "@/lib/vietnamese";
import { autocompleteUsingSp, queryProducts } from "@/lib/productService";

export const dynamic = "force-dynamic";

const POPULAR_SEARCHES = [
  "Mì Hảo Hảo",
  "Sữa tươi Vinamilk",
  "Gạo ST25",
  "Coca-Cola",
  "Nước mắm Chin-su",
  "Dầu ăn Neptune",
  "Nước giặt Omo",
  "Snack Oishi",
];

export async function GET(request: NextRequest) {
  try {
    const q = (request.nextUrl.searchParams.get("q") ?? "").trim();
    const limit = Math.min(
      10,
      Math.max(1, Number(request.nextUrl.searchParams.get("limit") ?? "6") || 6)
    );

    if (!q) {
      const topProducts = await queryProducts({ sort: "best-seller", limit: 4 });
      return NextResponse.json({
        success: true,
        query: "",
        suggestions: topProducts.items.map((p) => ({
          id: p.id,
          sku: p.sku,
          name: p.name,
          slug: p.slug,
          price: p.price,
          originalPrice: p.originalPrice,
          discountPercent: p.discountPercent,
          image: p.image,
          category: p.category,
          isFlashSale: p.isFlashSale,
          inStock: p.sellableStock > 0,
        })),
        categories: [],
        brands: [],
        popularKeywords: POPULAR_SEARCHES,
      });
    }

    const qNorm = normalizeVietnamese(q);
    const pool = await getSqlPool();

    const [spItems, fullResult, catsRes, brandsRes] = await Promise.all([
      autocompleteUsingSp(q, limit),
      queryProducts({ q, limit }),
      pool
        .request()
        .query("SELECT CategoryId, CategoryName, Slug FROM dbo.Categories WHERE IsVisible = 1"),
      pool
        .request()
        .query("SELECT BrandId, BrandName, Slug, LogoUrl FROM dbo.Brands WHERE IsVisible = 1"),
    ]);

    const suggestionsSource = spItems.length > 0 ? spItems : fullResult.items;

    const matchedCategories = (
      catsRes.recordset as Array<{ CategoryId: number; CategoryName: string; Slug: string }>
    )
      .filter((c) => normalizeVietnamese(c.CategoryName).includes(qNorm))
      .slice(0, 4)
      .map((c) => ({ id: String(c.CategoryId), name: c.CategoryName, slug: c.Slug }));

    const matchedBrands = (
      brandsRes.recordset as Array<{
        BrandId: number;
        BrandName: string;
        Slug: string;
        LogoUrl: string | null;
      }>
    )
      .filter((b) => normalizeVietnamese(b.BrandName).includes(qNorm))
      .slice(0, 3)
      .map((b) => ({
        id: String(b.BrandId),
        name: b.BrandName,
        slug: b.Slug,
        logo: b.LogoUrl,
      }));

    return NextResponse.json({
      success: true,
      query: q,
      totalMatches: fullResult.pagination.total,
      suggestions: suggestionsSource.map((p) => ({
        id: p.id,
        sku: p.sku,
        name: p.name,
        slug: p.slug,
        price: p.price,
        originalPrice: p.originalPrice,
        discountPercent: p.discountPercent,
        image: p.image,
        category: p.category,
        isFlashSale: p.isFlashSale,
        inStock: p.sellableStock > 0,
      })),
      categories: matchedCategories,
      brands: matchedBrands,
      popularKeywords: POPULAR_SEARCHES,
    });
  } catch (error) {
    console.error("GET /api/search/autocomplete error:", error);
    return NextResponse.json(
      { success: false, error: "Lỗi tìm kiếm autocomplete SQL Server" },
      { status: 500 }
    );
  }
}
