import { NextRequest, NextResponse } from "next/server";
import { getSqlPool, sql } from "@/lib/sqlserver";
import { computeBatchStatus } from "@/lib/inventory";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const productId = Number(body.productId);
    const batchCode = String(body.batchCode ?? "").trim().toUpperCase();
    const importPrice = Math.max(0, Number(body.importPrice ?? 0));
    const quantityImported = Number(body.initialQuantity ?? body.quantityImported);
    const manufactureDate = body.manufactureDate ? new Date(body.manufactureDate) : null;
    const expiryDate = body.expiryDate ? new Date(body.expiryDate) : null;
    const importedBy = Number(body.importedBy ?? 2);

    if (!productId || !batchCode || !quantityImported || quantityImported <= 0) {
      return NextResponse.json(
        {
          success: false,
          error: "Vui lòng nhập đầy đủ Sản phẩm, Mã lô và Số lượng nhập (> 0)",
        },
        { status: 400 }
      );
    }

    if (
      (manufactureDate && Number.isNaN(manufactureDate.getTime())) ||
      (expiryDate && Number.isNaN(expiryDate.getTime()))
    ) {
      return NextResponse.json(
        { success: false, error: "Định dạng ngày NSX hoặc HSD không hợp lệ" },
        { status: 400 }
      );
    }

    if (manufactureDate && expiryDate && expiryDate <= manufactureDate) {
      return NextResponse.json(
        { success: false, error: "Hạn sử dụng (HSD) phải lớn hơn Ngày sản xuất (NSX)" },
        { status: 400 }
      );
    }

    const pool = await getSqlPool();
    const dupRes = await pool
      .request()
      .input("code", sql.VarChar(50), batchCode)
      .query("SELECT BatchId FROM dbo.ProductBatches WHERE BatchCode = @code");

    if (dupRes.recordset.length > 0) {
      return NextResponse.json(
        { success: false, error: `Mã lô "${batchCode}" đã tồn tại trong kho` },
        { status: 409 }
      );
    }

    const tx = pool.transaction();
    await tx.begin();
    try {
      const insertReq = tx.request();
      insertReq.input("productId", sql.Int, productId);
      insertReq.input("batchCode", sql.VarChar(50), batchCode);
      insertReq.input("importPrice", sql.Decimal(18, 0), importPrice);
      insertReq.input("qty", sql.Int, quantityImported);
      insertReq.input("mfg", sql.Date, manufactureDate);
      insertReq.input("exp", sql.Date, expiryDate);
      insertReq.input("importedBy", sql.Int, importedBy);

      const inserted = await insertReq.query(`
        INSERT INTO dbo.ProductBatches
          (ProductId, BatchCode, ImportPrice, QuantityImported, QuantityRemaining, ManufactureDate, ExpiryDate, ImportedBy)
        OUTPUT INSERTED.BatchId, INSERTED.BatchCode, INSERTED.QuantityRemaining, INSERTED.ExpiryDate
        VALUES
          (@productId, @batchCode, @importPrice, @qty, @qty, @mfg, @exp, @importedBy)
      `);

      // Sync sellable StockQuantity & latest CostPrice on Products
      const syncReq = tx.request();
      syncReq.input("productId", sql.Int, productId);
      syncReq.input("importPrice", sql.Decimal(18, 0), importPrice);
      await syncReq.query(`
        UPDATE dbo.Products
        SET
          StockQuantity = ISNULL((
            SELECT SUM(QuantityRemaining)
            FROM dbo.ProductBatches
            WHERE ProductId = @productId
              AND QuantityRemaining > 0
              AND (ExpiryDate IS NULL OR ExpiryDate >= CAST(GETDATE() AS DATE))
          ), 0),
          CostPrice = CASE WHEN @importPrice > 0 THEN @importPrice ELSE CostPrice END,
          UpdatedAt = SYSDATETIME()
        WHERE ProductId = @productId
      `);

      await tx.commit();
      const row = inserted.recordset[0];
      return NextResponse.json(
        {
          success: true,
          batch: {
            id: String(row.BatchId),
            batchId: row.BatchId,
            batchCode: row.BatchCode,
            status: computeBatchStatus(row.QuantityRemaining, row.ExpiryDate),
          },
        },
        { status: 201 }
      );
    } catch (err) {
      await tx.rollback();
      throw err;
    }
  } catch (error) {
    console.error("POST /api/admin/inventory/batches error:", error);
    return NextResponse.json(
      { success: false, error: "Không thể tạo lô nhập kho trên SQL Server" },
      { status: 500 }
    );
  }
}
