"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArchiveX,
  CalendarClock,
  Edit3,
  Package,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { formatVnd } from "@/lib/vietnamese";

interface BatchRow {
  id: string;
  batchId: number;
  batchCode: string;
  importPrice: number;
  initialQuantity: number;
  remainingQuantity: number;
  manufactureDate: string | null;
  expiryDate: string | null;
  daysLeft: number | null;
  status: "ACTIVE" | "NEAR_EXPIRY" | "EXPIRED" | "DEPLETED";
  importedAt: string;
  importedByName: string;
  product: {
    id: string;
    productId: number;
    sku: string;
    name: string;
    unit: string;
    image: string;
    category: { name: string };
  };
}

interface InventoryPayload {
  summary: {
    totalBatches: number;
    activeBatches: number;
    nearExpiryBatches: number;
    expiredBatches: number;
    depletedBatches: number;
    totalSellableUnits: number;
    totalInventoryCostValue: number;
    lowStockCount: number;
  };
  lowStockProducts: Array<{
    id: string;
    sku: string;
    name: string;
    unit: string;
    sellableStock: number;
    lowStockThreshold: number;
  }>;
  batches: BatchRow[];
  products: Array<{
    id: string;
    productId: number;
    sku: string;
    name: string;
    unit: string;
    price: number;
    costPrice: number;
  }>;
}

const STATUS_BADGE: Record<BatchRow["status"], { label: string; className: string }> = {
  ACTIVE: {
    label: "Còn hạn tốt",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  NEAR_EXPIRY: {
    label: "Sắp hết hạn",
    className: "bg-amber-50 text-amber-700 border-amber-200",
  },
  EXPIRED: {
    label: "Đã hết hạn",
    className: "bg-rose-50 text-rose-700 border-rose-200",
  },
  DEPLETED: {
    label: "Đã xuất hết",
    className: "bg-gray-100 text-gray-600 border-gray-200",
  },
};

export function InventoryPanel() {
  const [data, setData] = useState<InventoryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQ, setSearchQ] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingBatch, setEditingBatch] = useState<BatchRow | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const loadInventory = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (searchQ.trim()) params.set("q", searchQ.trim());

      const res = await fetch(`/api/admin/inventory?${params.toString()}`);
      const json = await res.json();
      if (json?.success) {
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQ]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadInventory();
    }, 150);
    return () => clearTimeout(t);
  }, [loadInventory]);

  const handleDisposeBatch = async (batch: BatchRow) => {
    if (
      !window.confirm(
        `Xác nhận xuất hủy toàn bộ ${batch.remainingQuantity} ${batch.product.unit} thuộc lô ${batch.batchCode}?`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/admin/inventory/batches/${batch.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "dispose" }),
    });
    const json = await res.json();
    if (json?.success) {
      setFeedback({ type: "ok", text: `Đã xuất hủy lô ${batch.batchCode}` });
      void loadInventory();
    } else {
      setFeedback({ type: "err", text: json?.error || "Không thể xuất hủy lô hàng" });
    }
  };

  const formatDate = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString("vi-VN") : "—";

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl text-sm font-medium flex items-center justify-between border ${
            feedback.type === "ok"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-rose-50 text-rose-800 border-rose-200"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {data && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-xs">
            <div className="text-xs text-gray-500">Tổng tồn bán được</div>
            <div className="text-2xl font-extrabold text-[#1b7dae] mt-1">
              {data.summary.totalSellableUnits.toLocaleString("vi-VN")}
            </div>
            <div className="text-[11px] text-gray-400 mt-1">
              {data.summary.totalBatches} lô trong ProductBatches
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-xs">
            <div className="text-xs text-gray-500">Giá trị tồn kho</div>
            <div className="text-2xl font-extrabold text-gray-900 mt-1">
              {formatVnd(data.summary.totalInventoryCostValue)}
            </div>
            <div className="text-[11px] text-gray-400 mt-1">Theo giá nhập tại lô</div>
          </div>

          <div className="bg-amber-50/70 rounded-2xl border border-amber-200 p-4 shadow-xs">
            <div className="text-xs text-amber-800 font-semibold flex items-center gap-1">
              <CalendarClock className="w-3.5 h-3.5" />
              Sắp hết hạn (≤ 30 ngày)
            </div>
            <div className="text-2xl font-extrabold text-amber-700 mt-1">
              {data.summary.nearExpiryBatches} lô
            </div>
            <button
              type="button"
              onClick={() => setStatusFilter("near-expiry")}
              className="text-[11px] text-amber-800 underline mt-1 cursor-pointer"
            >
              Lọc xem ngay
            </button>
          </div>

          <div className="bg-rose-50/70 rounded-2xl border border-rose-200 p-4 shadow-xs">
            <div className="text-xs text-rose-800 font-semibold flex items-center gap-1">
              <ArchiveX className="w-3.5 h-3.5" />
              Lô đã hết hạn (HSD)
            </div>
            <div className="text-2xl font-extrabold text-rose-700 mt-1">
              {data.summary.expiredBatches} lô
            </div>
            <button
              type="button"
              onClick={() => setStatusFilter("expired")}
              className="text-[11px] text-rose-800 underline mt-1 cursor-pointer"
            >
              Xử lý xuất hủy
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-xs">
            <div className="text-xs text-gray-500 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 text-orange-500" />
              SP sắp hết hàng (≤15)
            </div>
            <div className="text-2xl font-extrabold text-orange-600 mt-1">
              {data.summary.lowStockCount} SP
            </div>
            <div className="text-[11px] text-gray-400 mt-1">Cần nhập thêm hàng</div>
          </div>
        </div>
      )}

      {data && data.lowStockProducts.length > 0 && (
        <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4 text-xs sm:text-sm">
          <div className="font-bold text-orange-900 flex items-center gap-1.5 mb-1.5">
            <AlertTriangle className="w-4 h-4 text-orange-600" />
            Cảnh báo sản phẩm tồn kho thấp:
          </div>
          <div className="flex flex-wrap gap-2">
            {data.lowStockProducts.map((p) => (
              <span
                key={p.id}
                className="bg-white border border-orange-200 text-orange-900 px-2.5 py-1 rounded-lg text-xs"
              >
                <strong>{p.name}</strong> ({p.sku}): còn{" "}
                <strong className="text-rose-600">{p.sellableStock}</strong> {p.unit}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "all", label: "Tất cả lô" },
            { id: "active", label: "Còn hạn tốt" },
            { id: "near-expiry", label: "Sắp hết hạn (≤30d)" },
            { id: "expired", label: "Đã hết hạn" },
            { id: "depleted", label: "Đã xuất hết" },
          ].map((tab) => (
            <button
              type="button"
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === tab.id
                  ? "bg-[#1b7dae] text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Tìm mã lô, tên SP, SKU..."
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              className="pl-9 pr-3 py-1.5 border border-gray-200 rounded-lg text-xs sm:text-sm focus:outline-hidden focus:border-[#1b7dae] w-60"
            />
          </div>

          <button
            type="button"
            onClick={() => void loadInventory()}
            className="p-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 cursor-pointer"
            title="Làm mới"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nhập lô hàng (NSX–HSD)</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-gray-50 text-gray-600 border-b border-gray-200 text-xs uppercase">
              <tr>
                <th className="py-3 px-4">Sản phẩm</th>
                <th className="py-3 px-4">Mã lô</th>
                <th className="py-3 px-4">Giá nhập</th>
                <th className="py-3 px-4">NSX</th>
                <th className="py-3 px-4">HSD</th>
                <th className="py-3 px-4">Tồn / Nhập</th>
                <th className="py-3 px-4">Người nhập</th>
                <th className="py-3 px-4">Trạng thái HSD</th>
                <th className="py-3 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-gray-400">
                    Đang tải dữ liệu kho từ SQL Server...
                  </td>
                </tr>
              ) : !data || data.batches.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-gray-500">
                    <Package className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                    Không có lô hàng nào phù hợp.
                  </td>
                </tr>
              ) : (
                data.batches.map((batch) => {
                  const badge = STATUS_BADGE[batch.status];
                  return (
                    <tr key={batch.id} className="hover:bg-gray-50/70">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5 max-w-[260px]">
                          <img
                            src={batch.product.image}
                            alt={batch.product.name}
                            className="w-10 h-10 rounded-lg object-contain bg-gray-50 border border-gray-100 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-gray-900 line-clamp-1">
                              {batch.product.name}
                            </div>
                            <div className="text-[11px] text-gray-500">
                              {batch.product.sku} • {batch.product.category.name}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-gray-800">
                        {batch.batchCode}
                      </td>
                      <td className="py-3 px-4 font-medium text-gray-800 whitespace-nowrap">
                        {formatVnd(batch.importPrice)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-gray-700">
                        {formatDate(batch.manufactureDate)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-gray-900">
                          {formatDate(batch.expiryDate)}
                        </div>
                        {batch.daysLeft !== null && (
                          <div
                            className={`text-[11px] font-medium ${
                              batch.daysLeft < 0
                                ? "text-rose-600"
                                : batch.daysLeft <= 30
                                ? "text-amber-600"
                                : "text-emerald-600"
                            }`}
                          >
                            {batch.daysLeft < 0
                              ? `Quá hạn ${Math.abs(batch.daysLeft)} ngày`
                              : `Còn ${batch.daysLeft} ngày`}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-bold text-gray-900">
                          {batch.remainingQuantity}
                        </span>
                        <span className="text-gray-400">
                          {" "}
                          / {batch.initialQuantity} {batch.product.unit}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-600">
                        {batch.importedByName}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full border ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingBatch(batch)}
                            className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:text-[#1b7dae] hover:border-[#1b7dae] cursor-pointer"
                            title="Điều chỉnh SL / NSX-HSD"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {batch.remainingQuantity > 0 && (
                            <button
                              type="button"
                              onClick={() => void handleDisposeBatch(batch)}
                              className="px-2 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                              title="Xuất hủy hàng hết hạn / hư hỏng"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Xuất hủy</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showCreateModal && data && (
        <CreateBatchModal
          products={data.products}
          onClose={() => setShowCreateModal(false)}
          onCreated={(msg) => {
            setShowCreateModal(false);
            setFeedback({ type: "ok", text: msg });
            void loadInventory();
          }}
        />
      )}

      {editingBatch && (
        <EditBatchModal
          batch={editingBatch}
          onClose={() => setEditingBatch(null)}
          onUpdated={(msg) => {
            setEditingBatch(null);
            setFeedback({ type: "ok", text: msg });
            void loadInventory();
          }}
        />
      )}
    </div>
  );
}

function CreateBatchModal({
  products,
  onClose,
  onCreated,
}: {
  products: InventoryPayload["products"];
  onClose: () => void;
  onCreated: (msg: string) => void;
}) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const sixMonthsLater = new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10);

  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [batchCode, setBatchCode] = useState(
    `LOT-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${Math.floor(
      100 + Math.random() * 900
    )}`
  );
  const [manufactureDate, setManufactureDate] = useState(todayStr);
  const [expiryDate, setExpiryDate] = useState(sixMonthsLater);
  const [importPrice, setImportPrice] = useState(
    String(products[0]?.costPrice ?? 10000)
  );
  const [initialQuantity, setInitialQuantity] = useState("50");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/inventory/batches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: Number(productId),
          batchCode,
          manufactureDate,
          expiryDate,
          importPrice: Number(importPrice),
          initialQuantity: Number(initialQuantity),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error || "Không thể nhập lô hàng");
        return;
      }
      onCreated(`Đã nhập lô hàng ${batchCode} vào SQL Server thành công!`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <h3 className="text-lg font-bold text-gray-900">
            Nhập lô hàng mới (NSX – HSD)
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-gray-400 hover:text-gray-700 cursor-pointer"
          >
            Đóng
          </button>
        </div>

        {error && (
          <div className="p-3 bg-rose-50 text-rose-700 text-xs rounded-xl border border-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Sản phẩm
            </label>
            <select
              value={productId}
              onChange={(e) => {
                setProductId(e.target.value);
                const found = products.find((p) => p.id === e.target.value);
                if (found) setImportPrice(String(found.costPrice));
              }}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
              required
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.sku}] {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Mã lô (BatchCode)
            </label>
            <input
              type="text"
              value={batchCode}
              onChange={(e) => setBatchCode(e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm font-mono"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Ngày sản xuất (NSX)
              </label>
              <input
                type="date"
                value={manufactureDate}
                onChange={(e) => setManufactureDate(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Hạn sử dụng (HSD)
              </label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Số lượng nhập
              </label>
              <input
                type="number"
                min={1}
                value={initialQuantity}
                onChange={(e) => setInitialQuantity(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Giá nhập (VNĐ/đơn vị)
              </label>
              <input
                type="number"
                min={0}
                value={importPrice}
                onChange={(e) => setImportPrice(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
                required
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-gray-200 text-gray-700 text-xs font-semibold cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {submitting ? "Đang lưu..." : "Xác nhận nhập kho"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditBatchModal({
  batch,
  onClose,
  onUpdated,
}: {
  batch: BatchRow;
  onClose: () => void;
  onUpdated: (msg: string) => void;
}) {
  const [remainingQuantity, setRemainingQuantity] = useState(
    String(batch.remainingQuantity)
  );
  const [manufactureDate, setManufactureDate] = useState(
    batch.manufactureDate ? batch.manufactureDate.slice(0, 10) : ""
  );
  const [expiryDate, setExpiryDate] = useState(
    batch.expiryDate ? batch.expiryDate.slice(0, 10) : ""
  );
  const [importPrice, setImportPrice] = useState(String(batch.importPrice));
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/inventory/batches/${batch.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          remainingQuantity: Number(remainingQuantity),
          manufactureDate: manufactureDate || null,
          expiryDate: expiryDate || null,
          importPrice: Number(importPrice),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error || "Không thể cập nhật lô hàng");
        return;
      }
      onUpdated(`Đã cập nhật lô ${batch.batchCode}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <h3 className="text-base font-bold text-gray-900">
            Điều chỉnh lô {batch.batchCode}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-gray-400 hover:text-gray-700 cursor-pointer"
          >
            Đóng
          </button>
        </div>

        {error && (
          <div className="p-3 bg-rose-50 text-rose-700 text-xs rounded-xl border border-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                SL tồn ({batch.product.unit})
              </label>
              <input
                type="number"
                min={0}
                value={remainingQuantity}
                onChange={(e) => setRemainingQuantity(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Giá nhập (VNĐ)
              </label>
              <input
                type="number"
                min={0}
                value={importPrice}
                onChange={(e) => setImportPrice(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                NSX
              </label>
              <input
                type="date"
                value={manufactureDate}
                onChange={(e) => setManufactureDate(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                HSD
              </label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-gray-200 text-gray-700 text-xs font-semibold cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-[#1b7dae] hover:bg-[#145d82] text-white text-xs font-semibold cursor-pointer"
            >
              {submitting ? "Đang lưu..." : "Lưu thay đổi"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
