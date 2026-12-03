export type BatchStatus = "ACTIVE" | "NEAR_EXPIRY" | "EXPIRED" | "DEPLETED";

export const NEAR_EXPIRY_DAYS = 30;

export function getDaysUntilExpiry(expiryDate: Date | string | null, now = new Date()): number | null {
  if (!expiryDate) return null;
  const exp = typeof expiryDate === "string" ? new Date(expiryDate) : expiryDate;
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const expDay = new Date(exp.getFullYear(), exp.getMonth(), exp.getDate());
  return Math.ceil((expDay.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24));
}

export function computeBatchStatus(
  quantityRemaining: number,
  expiryDate: Date | string | null,
  now = new Date()
): BatchStatus {
  if (quantityRemaining <= 0) {
    return "DEPLETED";
  }
  const daysLeft = getDaysUntilExpiry(expiryDate, now);
  if (daysLeft !== null && daysLeft < 0) {
    return "EXPIRED";
  }
  if (daysLeft !== null && daysLeft <= NEAR_EXPIRY_DAYS) {
    return "NEAR_EXPIRY";
  }
  return "ACTIVE";
}

export interface BatchSummaryInput {
  BatchId: number;
  BatchCode: string;
  ManufactureDate: Date | string | null;
  ExpiryDate: Date | string | null;
  QuantityRemaining: number;
}

export function summarizeProductBatches(batches: BatchSummaryInput[], now = new Date()) {
  let sellableStock = 0;
  let expiredStock = 0;
  let nearExpiryStock = 0;

  const sellableBatches: Array<{
    batchId: number;
    batchCode: string;
    manufactureDate: string | null;
    expiryDate: string | null;
    quantityRemaining: number;
    daysLeft: number | null;
    status: BatchStatus;
    sortExpiryMs: number;
  }> = [];

  for (const b of batches) {
    const status = computeBatchStatus(b.QuantityRemaining, b.ExpiryDate, now);
    const daysLeft = getDaysUntilExpiry(b.ExpiryDate, now);

    if (status === "EXPIRED") {
      expiredStock += Math.max(0, b.QuantityRemaining);
      continue;
    }

    if (b.QuantityRemaining > 0) {
      sellableStock += b.QuantityRemaining;
      if (status === "NEAR_EXPIRY") {
        nearExpiryStock += b.QuantityRemaining;
      }
      const mfgIso = b.ManufactureDate
        ? new Date(b.ManufactureDate).toISOString()
        : null;
      const expIso = b.ExpiryDate ? new Date(b.ExpiryDate).toISOString() : null;
      sellableBatches.push({
        batchId: b.BatchId,
        batchCode: b.BatchCode,
        manufactureDate: mfgIso,
        expiryDate: expIso,
        quantityRemaining: b.QuantityRemaining,
        daysLeft,
        status,
        sortExpiryMs: b.ExpiryDate
          ? new Date(b.ExpiryDate).getTime()
          : Number.MAX_SAFE_INTEGER,
      });
    }
  }

  sellableBatches.sort((a, b) => a.sortExpiryMs - b.sortExpiryMs);
  const next = sellableBatches[0] ?? null;

  return {
    sellableStock,
    expiredStock,
    nearExpiryStock,
    nextFefoBatch: next
      ? {
          batchId: next.batchId,
          batchCode: next.batchCode,
          manufactureDate: next.manufactureDate,
          expiryDate: next.expiryDate,
          remainingQuantity: next.quantityRemaining,
          daysLeft: next.daysLeft,
          status: next.status,
        }
      : null,
  };
}
