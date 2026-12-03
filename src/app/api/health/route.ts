import { NextResponse } from "next/server";
import { getSqlConfigSummary, getSqlPool } from "@/lib/sqlserver";
import { computeBatchStatus } from "@/lib/inventory";

export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = Date.now();
  const cfg = getSqlConfigSummary();

  try {
    const pool = await getSqlPool();
    const serverInfoRes = await pool.request().query(`
      SELECT
        @@SERVERNAME AS ServerName,
        DB_NAME() AS DatabaseName,
        CAST(SERVERPROPERTY('Edition') AS NVARCHAR(200)) AS Edition
    `);
    const latencyMs = Date.now() - startedAt;

    const countsRes = await pool.request().query(`
      SELECT
        (SELECT COUNT(*) FROM dbo.Categories WHERE IsVisible = 1) AS categories,
        (SELECT COUNT(*) FROM dbo.Brands WHERE IsVisible = 1) AS brands,
        (SELECT COUNT(*) FROM dbo.Products WHERE IsDeleted = 0 AND IsVisible = 1) AS products,
        (SELECT COUNT(*) FROM dbo.ProductBatches) AS inventoryBatches,
        (SELECT COUNT(*) FROM dbo.FlashSales WHERE IsActive = 1 AND SYSDATETIME() BETWEEN StartTime AND EndTime) AS activeFlashSales,
        (SELECT COUNT(*) FROM dbo.Users) AS users,
        (SELECT COUNT(*) FROM dbo.Orders) AS orders
    `);

    const [batchesRes, productsRes] = await Promise.all([
      pool.request().query(`
        SELECT ProductId, QuantityRemaining, ExpiryDate
        FROM dbo.ProductBatches
      `),
      pool.request().query(`
        SELECT ProductId, StockQuantity
        FROM dbo.Products
        WHERE IsDeleted = 0 AND IsVisible = 1
      `),
    ]);

    const now = new Date();
    let expiredBatches = 0;
    let nearExpiryBatches = 0;
    const sellableByProduct = new Map<number, number>();

    for (const b of batchesRes.recordset as Array<{
      ProductId: number;
      QuantityRemaining: number;
      ExpiryDate: Date | null;
    }>) {
      const status = computeBatchStatus(b.QuantityRemaining, b.ExpiryDate, now);
      if (status === "EXPIRED") {
        expiredBatches += 1;
      } else if (status === "NEAR_EXPIRY") {
        nearExpiryBatches += 1;
      }
      if (status !== "EXPIRED" && b.QuantityRemaining > 0) {
        sellableByProduct.set(
          b.ProductId,
          (sellableByProduct.get(b.ProductId) ?? 0) + b.QuantityRemaining
        );
      }
    }

    const lowStockProducts = (
      productsRes.recordset as Array<{ ProductId: number; StockQuantity: number }>
    ).filter((p) => (sellableByProduct.get(p.ProductId) ?? p.StockQuantity) <= 15).length;

    const info = serverInfoRes.recordset[0];
    const counts = countsRes.recordset[0];

    return NextResponse.json({
      status: "ok",
      service: "bach-hoa-nhu-ngoc-api",
      timestamp: now.toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      environment: process.env.NODE_ENV ?? "development",
      database: {
        connected: true,
        provider: "sqlserver",
        server: info?.ServerName ?? cfg.server,
        databaseName: info?.DatabaseName ?? cfg.database,
        edition: info?.Edition ?? "SQL Server",
        authMode: cfg.authMode,
        latencyMs,
        counts: {
          categories: Number(counts.categories),
          brands: Number(counts.brands),
          products: Number(counts.products),
          inventoryBatches: Number(counts.inventoryBatches),
          activeFlashSales: Number(counts.activeFlashSales),
          users: Number(counts.users),
          orders: Number(counts.orders),
        },
      },
      inventoryAlerts: {
        expiredBatches,
        nearExpiryBatches,
        lowStockProducts,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: "error",
        service: "bach-hoa-nhu-ngoc-api",
        timestamp: new Date().toISOString(),
        database: {
          connected: false,
          provider: "sqlserver",
          server: cfg.server,
          databaseName: cfg.database,
          authMode: cfg.authMode,
          error: error instanceof Error ? error.message : "SQL Server connection failed",
        },
      },
      { status: 503 }
    );
  }
}
