import { NextRequest, NextResponse } from "next/server";
import { getSqlPool, sql } from "@/lib/sqlserver";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const numericId = Number(id);
    const body = await request.json();
    const pool = await getSqlPool();

    if (body.type === "item") {
      await pool
        .request()
        .input("id", sql.Int, numericId)
        .input("salePrice", sql.Decimal(18, 0), Number(body.salePrice))
        .input("qty", sql.Int, Number(body.quantity ?? body.stockLimit))
        .query(`
          UPDATE dbo.FlashSaleItems
          SET SalePrice = @salePrice, Quantity = @qty
          WHERE FlashSaleItemId = @id
        `);
      return NextResponse.json({ success: true });
    }

    const req = pool.request().input("id", sql.Int, numericId);
    const updates: string[] = [];

    if (body.title !== undefined) {
      req.input("title", sql.NVarChar(150), String(body.title).trim());
      updates.push("Title = @title");
    }
    if (body.startTime !== undefined) {
      req.input("startTime", sql.DateTime2, new Date(body.startTime));
      updates.push("StartTime = @startTime");
    }
    if (body.endTime !== undefined) {
      req.input("endTime", sql.DateTime2, new Date(body.endTime));
      updates.push("EndTime = @endTime");
    }
    if (body.isActive !== undefined) {
      req.input("isActive", sql.Bit, Boolean(body.isActive));
      updates.push("IsActive = @isActive");
    }

    if (updates.length > 0) {
      await req.query(`UPDATE dbo.FlashSales SET ${updates.join(", ")} WHERE FlashSaleId = @id`);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("PATCH /api/flash-sales/[id] error:", error);
    return NextResponse.json(
      { success: false, error: "Không thể cập nhật Flash Sale" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const numericId = Number(id);
    const type = request.nextUrl.searchParams.get("type");
    const pool = await getSqlPool();

    if (type === "item") {
      await pool
        .request()
        .input("id", sql.Int, numericId)
        .query("DELETE FROM dbo.FlashSaleItems WHERE FlashSaleItemId = @id");
      return NextResponse.json({ success: true });
    }

    await pool
      .request()
      .input("id", sql.Int, numericId)
      .query("DELETE FROM dbo.FlashSales WHERE FlashSaleId = @id");
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/flash-sales/[id] error:", error);
    return NextResponse.json(
      { success: false, error: "Không thể xóa Flash Sale (có thể đã phát sinh đơn hàng)" },
      { status: 500 }
    );
  }
}
