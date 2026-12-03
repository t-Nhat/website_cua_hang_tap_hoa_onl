import { NextRequest, NextResponse } from "next/server";
import { getSqlPool } from "@/lib/sqlserver";
import { BatchStatus, computeBatchStatus, getDaysUntilExpiry } from "@/lib/inventory";
import { normalizeVietnamese } from "@/lib/vietnamese";

export const dynamic = "force-dynamic";

const DEFAULT_IMG = "/images/product-placeholder.svg";
const LOW_STOCK_THRESHOLD = 15;

export async function GET(request: NextRequest) {
  try {
    const now = new Date();
    const statusFilter = request.nextUrl.searchParams.get("status") ?? "all";
    const q = (request.nextUrl.searchParams.get("q") ?? "").trim();

    const pool = await getSqlPool();
    const [batchesRes, productsRes, nearExpiryViewRes] = await Promise.all([
      pool.request().query(`
        SELECT
          b.BatchId, b.ProductId, b.BatchCode,
          CAST(b.ImportPrice AS FLOAT) AS ImportPrice,
          b.QuantityImported, b.QuantityRemaining,
          b.ManufactureDate, b.ExpiryDate, b.ImportedAt,
          u.FullName AS ImportedByName,
          p.ProductName, p.Slug, p.Unit, CAST(p.Price AS FLOAT) AS Price, p.ThumbnailUrl,
          c.CategoryName
        FROM dbo.ProductBatches b
        JOIN dbo.Products p ON p.ProductId = b.ProductId
        JOIN dbo.Categories c ON c.CategoryId = p.CategoryId
        LEFT JOIN dbo.Users u ON u.UserId = b.ImportedBy
        WHERE p.IsDeleted = 0
        ORDER BY CASE WHEN b.ExpiryDate IS NULL THEN 1 ELSE 0 END, b.ExpiryDate ASC, b.BatchId DESC
      `),
      pool.request().query(`
        SELECT
          p.ProductId, p.ProductName, p.Unit,
          CAST(p.Price AS FLOAT) AS Price,
          CAST(p.CostPrice AS FLOAT) AS CostPrice,
          p.StockQuantity,
          c.CategoryName
        FROM dbo.Products p
        JOIN dbo.Categories c ON c.CategoryId = p.CategoryId
        WHERE p.IsDeleted = 0
        ORDER BY p.ProductName ASC
      `),
      pool.request().query(`
        SELECT BatchId, DaysLeft FROM dbo.vw_NearExpiryBatches
      `),
    ]);

    const nearExpiryViewMap = new Map<number, number>();
    for (const r of nearExpiryViewRes.recordset as Array<{ BatchId: number; DaysLeft: number }>) {
      nearExpiryViewMap.set(r.BatchId, r.DaysLeft);
    }

    const stockByProduct = new Map<number, number>();
    let totalSellableUnits = 0;
    let totalInventoryCostValue = 0;
    let nearExpiryCount = 0;
    let expiredCount = 0;
    let activeCount = 0;
    let depletedCount = 0;

    const enrichedBatches = batchesRes.recordset.map((row) => {
      const status: BatchStatus = computeBatchStatus(
        row.QuantityRemaining,
        row.ExpiryDate,
        now
      );
      const daysLeft =
        nearExpiryViewMap.get(row.BatchId) ?? getDaysUntilExpiry(row.ExpiryDate, now);

      if (status === "EXPIRED") expiredCount += 1;
      else if (status === "NEAR_EXPIRY") nearExpiryCount += 1;
      else if (status === "ACTIVE") activeCount += 1;
      else depletedCount += 1;

      if (status !== "EXPIRED" && row.QuantityRemaining > 0) {
        totalSellableUnits += Number(row.QuantityRemaining);
        totalInventoryCostValue += Number(row.QuantityRemaining) * Number(row.ImportPrice);
        stockByProduct.set(
          row.ProductId,
          (stockByProduct.get(row.ProductId) ?? 0) + Number(row.QuantityRemaining)
        );
      }

      return {
        id: String(row.BatchId),
        batchId: Number(row.BatchId),
        batchCode: row.BatchCode as string,
        importPrice: Number(row.ImportPrice),
        initialQuantity: Number(row.QuantityImported),
        remainingQuantity: Number(row.QuantityRemaining),
        manufactureDate: row.ManufactureDate
          ? new Date(row.ManufactureDate).toISOString()
          : null,
        expiryDate: row.ExpiryDate ? new Date(row.ExpiryDate).toISOString() : null,
        daysLeft,
        status,
        importedAt: new Date(row.ImportedAt).toISOString(),
        importedByName: row.ImportedByName || "Nhân viên kho",
        product: {
          id: String(row.ProductId),
          productId: Number(row.ProductId),
          sku: `SP${String(row.ProductId).padStart(4, "0")}`,
          name: row.ProductName as string,
          slug: row.Slug as string,
          unit: row.Unit as string,
          price: Number(row.Price),
          image: (row.ThumbnailUrl as string | null) || DEFAULT_IMG,
          category: { name: row.CategoryName as string },
        },
      };
    });

    const productsList = productsRes.recordset.map((p) => ({
      id: String(p.ProductId),
      productId: Number(p.ProductId),
      sku: `SP${String(p.ProductId).padStart(4, "0")}`,
      name: p.ProductName as string,
      unit: p.Unit as string,
      price: Number(p.Price),
      costPrice: Number(p.CostPrice),
      sellableStock: stockByProduct.get(p.ProductId) ?? Number(p.StockQuantity),
      lowStockThreshold: LOW_STOCK_THRESHOLD,
      categoryName: p.CategoryName as string,
    }));

    const lowStockProducts = productsList.filter(
      (p) => p.sellableStock <= LOW_STOCK_THRESHOLD
    );

    let filteredBatches = enrichedBatches;
    if (statusFilter === "near-expiry") {
      filteredBatches = filteredBatches.filter((b) => b.status === "NEAR_EXPIRY");
    } else if (statusFilter === "expired") {
      filteredBatches = filteredBatches.filter((b) => b.status === "EXPIRED");
    } else if (statusFilter === "active") {
      filteredBatches = filteredBatches.filter((b) => b.status === "ACTIVE");
    } else if (statusFilter === "depleted") {
      filteredBatches = filteredBatches.filter((b) => b.status === "DEPLETED");
    }

    if (q) {
      const qNorm = normalizeVietnamese(q);
      filteredBatches = filteredBatches.filter((b) =>
        normalizeVietnamese(
          `${b.batchCode} ${b.product.name} ${b.product.sku} ${b.importedByName}`
        ).includes(qNorm)
      );
    }

    return NextResponse.json({
      success: true,
      summary: {
        totalBatches: enrichedBatches.length,
        activeBatches: activeCount,
        nearExpiryBatches: nearExpiryCount,
        expiredBatches: expiredCount,
        depletedBatches: depletedCount,
        totalSellableUnits,
        totalInventoryCostValue,
        lowStockCount: lowStockProducts.length,
      },
      lowStockProducts,
      batches: filteredBatches,
      products: productsList,
    });
  } catch (error) {
    console.error("GET /api/admin/inventory error:", error);
    return NextResponse.json(
      { success: false, error: "Không thể tải dữ liệu kho từ SQL Server" },
      { status: 500 }
    );
  }
}
