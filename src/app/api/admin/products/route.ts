import { NextRequest, NextResponse } from "next/server";
import { getSqlPool, sql } from "@/lib/sqlserver";
import { normalizeVietnamese, slugifyVietnamese } from "@/lib/vietnamese";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      name,
      price,
      costPrice = 0,
      unit = "Gói",
      categoryId,
      brandId,
      image,
      shortDescription,
      description,
      stockQuantity = 0,
    } = body;

    if (!name || price === undefined || !categoryId) {
      return NextResponse.json(
        { success: false, error: "Vui lòng nhập Tên sản phẩm, Giá bán và Danh mục" },
        { status: 400 }
      );
    }

    const cleanName = String(name).trim();
    const nameSearch = normalizeVietnamese(cleanName);
    const baseSlug = slugifyVietnamese(cleanName) || `sp-${Date.now()}`;

    const pool = await getSqlPool();
    const slugCheck = await pool
      .request()
      .input("slug", sql.VarChar(220), baseSlug)
      .query("SELECT ProductId FROM dbo.Products WHERE Slug = @slug");
    const finalSlug =
      slugCheck.recordset.length > 0
        ? `${baseSlug}-${Date.now().toString().slice(-4)}`
        : baseSlug;

    const inserted = await pool
      .request()
      .input("catId", sql.Int, Number(categoryId))
      .input("brandId", sql.Int, brandId ? Number(brandId) : null)
      .input("name", sql.NVarChar(200), cleanName)
      .input("nameSearch", sql.NVarChar(200), nameSearch)
      .input("slug", sql.VarChar(220), finalSlug)
      .input("unit", sql.NVarChar(30), String(unit).trim())
      .input("price", sql.Decimal(18, 0), Number(price))
      .input("costPrice", sql.Decimal(18, 0), Number(costPrice) || 0)
      .input("stockQty", sql.Int, Math.max(0, Number(stockQuantity) || 0))
      .input("thumb", sql.VarChar(500), image?.trim() || null)
      .input("shortDesc", sql.NVarChar(500), shortDescription?.trim() || null)
      .input("desc", sql.NVarChar(sql.MAX), description?.trim() || null)
      .query(`
        INSERT INTO dbo.Products
          (CategoryId, BrandId, ProductName, NameSearch, Slug, Unit, Price, CostPrice, StockQuantity, ThumbnailUrl, ShortDesc, Description, IsVisible, IsDeleted, SoldCount)
        OUTPUT INSERTED.ProductId, INSERTED.Slug
        VALUES
          (@catId, @brandId, @name, @nameSearch, @slug, @unit, @price, @costPrice, @stockQty, @thumb, @shortDesc, @desc, 1, 0, 0)
      `);

    return NextResponse.json(
      { success: true, product: inserted.recordset[0] },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/admin/products error:", error);
    return NextResponse.json(
      { success: false, error: "Không thể thêm sản phẩm vào SQL Server" },
      { status: 500 }
    );
  }
}
