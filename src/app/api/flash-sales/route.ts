import { NextRequest, NextResponse } from "next/server";
import { getSqlPool, sql } from "@/lib/sqlserver";

export const dynamic = "force-dynamic";

const DEFAULT_IMG = "/images/product-placeholder.svg";

export async function GET(request: NextRequest) {
  try {
    const includeAll = request.nextUrl.searchParams.get("all") === "true";
    const pool = await getSqlPool();

    const campaignsRes = await pool.request().query(`
      SELECT
        FlashSaleId, Title, StartTime, EndTime, IsActive, CreatedBy,
        CASE WHEN IsActive = 1 AND SYSDATETIME() BETWEEN StartTime AND EndTime THEN 1 ELSE 0 END AS IsLiveNow
      FROM dbo.FlashSales
      ${includeAll ? "" : "WHERE IsActive = 1 AND SYSDATETIME() BETWEEN StartTime AND EndTime"}
      ORDER BY IsLiveNow DESC, StartTime DESC, FlashSaleId DESC
    `);

    const itemsRes = await pool.request().query(`
      SELECT
        fi.FlashSaleItemId, fi.FlashSaleId, fi.ProductId, fi.BatchId,
        CAST(fi.SalePrice AS FLOAT) AS SalePrice,
        fi.Quantity, fi.SoldQuantity,
        p.ProductName, p.Slug, p.Unit, p.ThumbnailUrl, p.StockQuantity,
        CAST(p.Price AS FLOAT) AS OriginalPrice,
        c.CategoryName, c.Slug AS CategorySlug,
        pb.BatchCode, pb.ExpiryDate
      FROM dbo.FlashSaleItems fi
      JOIN dbo.Products p ON p.ProductId = fi.ProductId
      JOIN dbo.Categories c ON c.CategoryId = p.CategoryId
      LEFT JOIN dbo.ProductBatches pb ON pb.BatchId = fi.BatchId
      WHERE p.IsDeleted = 0
      ORDER BY fi.FlashSaleItemId ASC
    `);

    const itemsByCampaign = new Map<number, Array<Record<string, unknown>>>();
    for (const row of itemsRes.recordset) {
      const orig = Number(row.OriginalPrice);
      const sale = Number(row.SalePrice);
      const discountPercent =
        orig > sale ? Math.round(((orig - sale) / orig) * 100) : 0;

      const list = itemsByCampaign.get(row.FlashSaleId) ?? [];
      list.push({
        id: String(row.ProductId),
        flashSaleItemId: row.FlashSaleItemId,
        productId: row.ProductId,
        sku: `SP${String(row.ProductId).padStart(4, "0")}`,
        name: row.ProductName,
        slug: row.Slug,
        image: row.ThumbnailUrl || DEFAULT_IMG,
        unit: row.Unit,
        category: row.CategoryName,
        categorySlug: row.CategorySlug,
        price: sale,
        salePrice: sale,
        originalPrice: orig,
        discountPercent,
        stockLimit: Number(row.Quantity),
        totalStock: Number(row.Quantity),
        soldCount: Number(row.SoldQuantity),
        sellableStock: Number(row.StockQuantity),
        batchId: row.BatchId,
        batchCode: row.BatchCode ?? null,
        batchExpiryDate: row.ExpiryDate ? new Date(row.ExpiryDate).toISOString() : null,
      });
      itemsByCampaign.set(row.FlashSaleId, list);
    }

    const campaigns = campaignsRes.recordset.map((c) => ({
      id: String(c.FlashSaleId),
      flashSaleId: c.FlashSaleId,
      title: c.Title,
      startTime: new Date(c.StartTime).toISOString(),
      endTime: new Date(c.EndTime).toISOString(),
      isActive: Boolean(c.IsActive),
      isLiveNow: Boolean(c.IsLiveNow),
      items: itemsByCampaign.get(c.FlashSaleId) ?? [],
    }));

    return NextResponse.json({
      success: true,
      serverTime: new Date().toISOString(),
      campaigns,
      activeCampaign: campaigns.find((c) => c.isLiveNow) ?? campaigns[0] ?? null,
    });
  } catch (error) {
    console.error("GET /api/flash-sales error:", error);
    return NextResponse.json(
      { success: false, error: "Không thể tải danh sách Flash Sale từ SQL Server" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const pool = await getSqlPool();

    if (body.action === "add_item") {
      const flashSaleId = Number(body.flashSaleId ?? body.campaignId);
      const productId = Number(body.productId);
      const batchId = body.batchId ? Number(body.batchId) : null;
      const salePrice = Number(body.salePrice);
      const quantity = Number(body.quantity ?? body.stockLimit);

      if (!flashSaleId || !productId || Number.isNaN(salePrice) || !quantity || quantity <= 0) {
        return NextResponse.json(
          { success: false, error: "Thiếu thông tin sản phẩm Flash Sale hợp lệ" },
          { status: 400 }
        );
      }

      const existingRes = await pool
        .request()
        .input("fid", sql.Int, flashSaleId)
        .input("pid", sql.Int, productId)
        .query(`
          SELECT FlashSaleItemId FROM dbo.FlashSaleItems
          WHERE FlashSaleId = @fid AND ProductId = @pid
        `);

      if (existingRes.recordset.length > 0) {
        await pool
          .request()
          .input("id", sql.Int, existingRes.recordset[0].FlashSaleItemId)
          .input("batchId", sql.Int, batchId)
          .input("salePrice", sql.Decimal(18, 0), salePrice)
          .input("qty", sql.Int, quantity)
          .query(`
            UPDATE dbo.FlashSaleItems
            SET BatchId = @batchId, SalePrice = @salePrice, Quantity = @qty
            WHERE FlashSaleItemId = @id
          `);
      } else {
        await pool
          .request()
          .input("fid", sql.Int, flashSaleId)
          .input("pid", sql.Int, productId)
          .input("batchId", sql.Int, batchId)
          .input("salePrice", sql.Decimal(18, 0), salePrice)
          .input("qty", sql.Int, quantity)
          .query(`
            INSERT INTO dbo.FlashSaleItems (FlashSaleId, ProductId, BatchId, SalePrice, Quantity, SoldQuantity)
            VALUES (@fid, @pid, @batchId, @salePrice, @qty, 0)
          `);
      }

      return NextResponse.json({ success: true }, { status: 201 });
    }

    const { title, startTime, endTime, isActive = true } = body;
    if (!title || !startTime || !endTime) {
      return NextResponse.json(
        { success: false, error: "Vui lòng nhập tên, thời gian bắt đầu và kết thúc" },
        { status: 400 }
      );
    }

    const start = new Date(startTime);
    const end = new Date(endTime);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      return NextResponse.json(
        { success: false, error: "Thời gian kết thúc phải sau thời gian bắt đầu" },
        { status: 400 }
      );
    }

    const insertRes = await pool
      .request()
      .input("title", sql.NVarChar(150), String(title).trim())
      .input("startTime", sql.DateTime2, start)
      .input("endTime", sql.DateTime2, end)
      .input("isActive", sql.Bit, Boolean(isActive))
      .query(`
        INSERT INTO dbo.FlashSales (Title, StartTime, EndTime, IsActive, CreatedBy)
        OUTPUT INSERTED.FlashSaleId
        VALUES (@title, @startTime, @endTime, @isActive, 1)
      `);

    return NextResponse.json(
      { success: true, flashSaleId: insertRes.recordset[0]?.FlashSaleId },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/flash-sales error:", error);
    return NextResponse.json(
      { success: false, error: "Không thể lưu chiến dịch Flash Sale" },
      { status: 500 }
    );
  }
}
