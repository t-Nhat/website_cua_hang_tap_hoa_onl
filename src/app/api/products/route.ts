import { NextRequest, NextResponse } from "next/server";
import { queryProducts } from "@/lib/productService";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const q = searchParams.get("q") ?? searchParams.get("query") ?? undefined;
    const category = searchParams.get("category") ?? undefined;
    const brand = searchParams.get("brand") ?? undefined;
    const priceRange = searchParams.get("priceRange") ?? undefined;
    const minPriceRaw = searchParams.get("minPrice");
    const maxPriceRaw = searchParams.get("maxPrice");
    const sort = searchParams.get("sort") ?? "default";
    const flashSaleOnly = searchParams.get("flashSale") === "true";
    const includeHidden =
      searchParams.get("includeHidden") === "true" ||
      searchParams.get("includeInactive") === "true";
    const page = Number(searchParams.get("page") ?? "1") || 1;
    const limit = Number(searchParams.get("limit") ?? "50") || 50;

    const result = await queryProducts({
      q,
      category,
      brand,
      priceRange,
      minPrice: minPriceRaw ? Number(minPriceRaw) : undefined,
      maxPrice: maxPriceRaw ? Number(maxPriceRaw) : undefined,
      sort,
      flashSaleOnly,
      includeHidden,
      page,
      limit,
    });

    return NextResponse.json({
      success: true,
      products: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    console.error("GET /api/products error:", error);
    return NextResponse.json(
      { success: false, error: "Không thể tải danh sách sản phẩm" },
      { status: 500 }
    );
  }
}
