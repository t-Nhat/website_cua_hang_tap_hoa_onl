import { NextResponse } from "next/server";
import { getBrandsList, getCategoryTree } from "@/lib/productService";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [categories, brands] = await Promise.all([
      getCategoryTree(),
      getBrandsList(),
    ]);

    return NextResponse.json({
      success: true,
      categories,
      brands,
    });
  } catch (error) {
    console.error("GET /api/categories error:", error);
    return NextResponse.json(
      { success: false, error: "Không thể tải danh mục sản phẩm từ SQL Server" },
      { status: 500 }
    );
  }
}
