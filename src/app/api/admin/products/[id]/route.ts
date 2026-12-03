import { NextRequest, NextResponse } from "next/server";
import { getSqlPool, sql } from "@/lib/sqlserver";
import { normalizeVietnamese } from "@/lib/vietnamese";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const productId = Number(id);
    const body = await request.json();

    const pool = await getSqlPool();
    const req = pool.request().input("id", sql.Int, productId);
    const updates: string[] = ["UpdatedAt = SYSDATETIME()"];

    if (body.name !== undefined) {
      const cleanName = String(body.name).trim();
      req.input("name", sql.NVarChar(200), cleanName);
      req.input("nameSearch", sql.NVarChar(200), normalizeVietnamese(cleanName));
      updates.push("ProductName = @name", "NameSearch = @nameSearch");
    }
    if (body.price !== undefined) {
      req.input("price", sql.Decimal(18, 0), Number(body.price));
      updates.push("Price = @price");
    }
    if (body.costPrice !== undefined) {
      req.input("costPrice", sql.Decimal(18, 0), Number(body.costPrice));
      updates.push("CostPrice = @costPrice");
    }
    if (body.unit !== undefined) {
      req.input("unit", sql.NVarChar(30), String(body.unit).trim());
      updates.push("Unit = @unit");
    }
    if (body.categoryId !== undefined) {
      req.input("catId", sql.Int, Number(body.categoryId));
      updates.push("CategoryId = @catId");
    }
    if (body.brandId !== undefined) {
      req.input("brandId", sql.Int, body.brandId ? Number(body.brandId) : null);
      updates.push("BrandId = @brandId");
    }
    if (body.image !== undefined) {
      req.input("thumb", sql.VarChar(500), body.image?.trim() || null);
      updates.push("ThumbnailUrl = @thumb");
    }
    if (body.isVisible !== undefined || body.isActive !== undefined) {
      const visible = Boolean(body.isVisible ?? body.isActive);
      req.input("isVisible", sql.Bit, visible);
      updates.push("IsVisible = @isVisible");
    }

    await req.query(`UPDATE dbo.Products SET ${updates.join(", ")} WHERE ProductId = @id`);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("PATCH /api/admin/products/[id] error:", error);
    return NextResponse.json(
      { success: false, error: "Không thể cập nhật sản phẩm" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const productId = Number(id);
    const pool = await getSqlPool();

    await pool
      .request()
      .input("id", sql.Int, productId)
      .query("UPDATE dbo.Products SET IsDeleted = 1, IsVisible = 0, UpdatedAt = SYSDATETIME() WHERE ProductId = @id");

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/products/[id] error:", error);
    return NextResponse.json(
      { success: false, error: "Không thể xóa sản phẩm" },
      { status: 500 }
    );
  }
}
