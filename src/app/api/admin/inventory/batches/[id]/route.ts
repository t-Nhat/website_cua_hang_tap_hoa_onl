import { NextRequest, NextResponse } from "next/server";
import { getSqlPool, sql } from "@/lib/sqlserver";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const batchId = Number(id);
    const body = await request.json();

    const pool = await getSqlPool();
    const existingRes = await pool
      .request()
      .input("id", sql.Int, batchId)
      .query(`
        SELECT BatchId, ProductId, QuantityRemaining, ManufactureDate, ExpiryDate, ImportPrice
        FROM dbo.ProductBatches
        WHERE BatchId = @id
      `);

    const existing = existingRes.recordset[0];
    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Không tìm thấy lô hàng" },
        { status: 404 }
      );
    }

    const nextQty =
      body.action === "dispose"
        ? 0
        : body.remainingQuantity !== undefined
        ? Math.max(0, Number(body.remainingQuantity))
        : Number(existing.QuantityRemaining);

    const nextMfg = body.manufactureDate
      ? new Date(body.manufactureDate)
      : existing.ManufactureDate
      ? new Date(existing.ManufactureDate)
      : null;

    const nextExp = body.expiryDate
      ? new Date(body.expiryDate)
      : existing.ExpiryDate
      ? new Date(existing.ExpiryDate)
      : null;

    const nextImportPrice =
      body.importPrice !== undefined
        ? Math.max(0, Number(body.importPrice))
        : Number(existing.ImportPrice);

    if (nextMfg && nextExp && nextExp <= nextMfg) {
      return NextResponse.json(
        { success: false, error: "Hạn sử dụng (HSD) phải lớn hơn Ngày sản xuất (NSX)" },
        { status: 400 }
      );
    }

    const tx = pool.transaction();
    await tx.begin();
    try {
      const updReq = tx.request();
      updReq.input("id", sql.Int, batchId);
      updReq.input("qty", sql.Int, nextQty);
      updReq.input("mfg", sql.Date, nextMfg);
      updReq.input("exp", sql.Date, nextExp);
      updReq.input("price", sql.Decimal(18, 0), nextImportPrice);

      await updReq.query(`
        UPDATE dbo.ProductBatches
        SET
          QuantityRemaining = @qty,
          ManufactureDate = @mfg,
          ExpiryDate = @exp,
          ImportPrice = @price
        WHERE BatchId = @id
      `);

      const syncReq = tx.request();
      syncReq.input("pid", sql.Int, existing.ProductId);
      await syncReq.query(`
        UPDATE dbo.Products
        SET
          StockQuantity = ISNULL((
            SELECT SUM(QuantityRemaining)
            FROM dbo.ProductBatches
            WHERE ProductId = @pid
              AND QuantityRemaining > 0
              AND (ExpiryDate IS NULL OR ExpiryDate >= CAST(GETDATE() AS DATE))
          ), 0),
          UpdatedAt = SYSDATETIME()
        WHERE ProductId = @pid
      `);

      await tx.commit();
      return NextResponse.json({ success: true });
    } catch (err) {
      await tx.rollback();
      throw err;
    }
  } catch (error) {
    console.error("PATCH /api/admin/inventory/batches/[id] error:", error);
    return NextResponse.json(
      { success: false, error: "Không thể cập nhật lô hàng" },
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
    const batchId = Number(id);
    const pool = await getSqlPool();

    const existingRes = await pool
      .request()
      .input("id", sql.Int, batchId)
      .query("SELECT ProductId FROM dbo.ProductBatches WHERE BatchId = @id");

    const existing = existingRes.recordset[0];
    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Không tìm thấy lô hàng" },
        { status: 404 }
      );
    }

    const tx = pool.transaction();
    await tx.begin();
    try {
      await tx.request()
        .input("id", sql.Int, batchId)
        .query("DELETE FROM dbo.ProductBatches WHERE BatchId = @id");

      await tx.request()
        .input("pid", sql.Int, existing.ProductId)
        .query(`
          UPDATE dbo.Products
          SET
            StockQuantity = ISNULL((
              SELECT SUM(QuantityRemaining)
              FROM dbo.ProductBatches
              WHERE ProductId = @pid
                AND QuantityRemaining > 0
                AND (ExpiryDate IS NULL OR ExpiryDate >= CAST(GETDATE() AS DATE))
            ), 0),
            UpdatedAt = SYSDATETIME()
          WHERE ProductId = @pid
        `);

      await tx.commit();
      return NextResponse.json({ success: true });
    } catch (err) {
      await tx.rollback();
      throw err;
    }
  } catch (error) {
    console.error("DELETE /api/admin/inventory/batches/[id] error:", error);
    return NextResponse.json(
      { success: false, error: "Không thể xóa lô hàng (có thể đã gắn đơn hàng/Flash Sale)" },
      { status: 500 }
    );
  }
}
