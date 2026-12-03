"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Flame, Plus, Trash2, Power } from "lucide-react";
import { formatVnd } from "@/lib/vietnamese";
import { ProductDTO } from "@/types/catalog";

interface FlashSaleCampaignRow {
  id: string;
  flashSaleId: number;
  title: string;
  startTime: string;
  endTime: string;
  isActive: boolean;
  isLiveNow: boolean;
  items: Array<{
    flashSaleItemId: number;
    productId: number;
    sku: string;
    name: string;
    salePrice: number;
    originalPrice: number;
    discountPercent: number;
    stockLimit: number;
    soldCount: number;
    batchCode: string | null;
  }>;
}

export function FlashSaleAdminPanel() {
  const [campaigns, setCampaigns] = useState<FlashSaleCampaignRow[]>([]);
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [newTitle, setNewTitle] = useState("");
  const [newEndHours, setNewEndHours] = useState("24");
  const [selectedCampaignId, setSelectedCampaignId] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [salePrice, setSalePrice] = useState("5000");
  const [stockLimit, setStockLimit] = useState("30");
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [fsRes, prodRes] = await Promise.all([
        fetch("/api/flash-sales?all=true"),
        fetch("/api/products?limit=100"),
      ]);
      const fsJson = await fsRes.json();
      const prodJson = await prodRes.json();
      if (fsJson?.success) {
        const list: FlashSaleCampaignRow[] = fsJson.campaigns ?? [];
        setCampaigns(list);
        if (!selectedCampaignId && list[0]) {
          setSelectedCampaignId(list[0].id);
        }
      }
      if (prodJson?.success) {
        const list: ProductDTO[] = prodJson.products ?? [];
        setProducts(list);
        if (!selectedProductId && list[0]) {
          setSelectedProductId(list[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [selectedCampaignId, selectedProductId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const now = new Date();
    const end = new Date(now.getTime() + Number(newEndHours || 24) * 3600 * 1000);
    const res = await fetch("/api/flash-sales", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTitle.trim(),
        startTime: now.toISOString(),
        endTime: end.toISOString(),
        isActive: true,
      }),
    });
    const json = await res.json();
    if (json?.success) {
      setNewTitle("");
      setFeedback("Đã tạo chiến dịch Flash Sale mới trên SQL Server!");
      void loadAll();
    }
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCampaignId || !selectedProductId) return;
    const selectedProduct = products.find((p) => p.id === selectedProductId);
    const res = await fetch("/api/flash-sales", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_item",
        flashSaleId: Number(selectedCampaignId),
        productId: Number(selectedProductId),
        batchId: selectedProduct?.nextFefoBatch?.batchId ?? null,
        salePrice: Number(salePrice),
        quantity: Number(stockLimit),
      }),
    });
    const json = await res.json();
    if (json?.success) {
      setFeedback("Đã thêm/cập nhật sản phẩm Flash Sale!");
      void loadAll();
    }
  };

  const handleToggleCampaign = async (camp: FlashSaleCampaignRow) => {
    await fetch(`/api/flash-sales/${camp.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !camp.isActive }),
    });
    void loadAll();
  };

  const handleDeleteItem = async (flashSaleItemId: number) => {
    await fetch(`/api/flash-sales/${flashSaleItemId}?type=item`, { method: "DELETE" });
    void loadAll();
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-sm flex items-center justify-between">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleCreateCampaign}
          className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs space-y-3"
        >
          <h3 className="font-bold text-base text-gray-900 flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#ff424e]" />
            Tạo chiến dịch Flash Sale mới
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <input
              type="text"
              placeholder="Tên chiến dịch (VD: Xả kho cận date)"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="sm:col-span-2 border border-gray-200 rounded-xl px-3 py-2"
              required
            />
            <input
              type="number"
              min={1}
              placeholder="Số giờ chạy"
              value={newEndHours}
              onChange={(e) => setNewEndHours(e.target.value)}
              className="border border-gray-200 rounded-xl px-3 py-2"
              required
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-[#ff424e] hover:bg-[#df323d] text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tạo chiến dịch</span>
          </button>
        </form>

        <form
          onSubmit={handleAddItem}
          className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs space-y-3"
        >
          <h3 className="font-bold text-base text-gray-900">
            Thêm / Cập nhật sản phẩm Flash Sale
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <select
              value={selectedCampaignId}
              onChange={(e) => setSelectedCampaignId(e.target.value)}
              className="border border-gray-200 rounded-xl px-3 py-2"
            >
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            <select
              value={selectedProductId}
              onChange={(e) => {
                setSelectedProductId(e.target.value);
                const found = products.find((p) => p.id === e.target.value);
                if (found) setSalePrice(String(Math.round(found.price * 0.8)));
              }}
              className="border border-gray-200 rounded-xl px-3 py-2"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatVnd(p.price)})
                </option>
              ))}
            </select>
            <input
              type="number"
              min={100}
              value={salePrice}
              onChange={(e) => setSalePrice(e.target.value)}
              placeholder="Giá Flash Sale"
              className="border border-gray-200 rounded-xl px-3 py-2"
              required
            />
            <input
              type="number"
              min={1}
              value={stockLimit}
              onChange={(e) => setStockLimit(e.target.value)}
              placeholder="Giới hạn suất bán"
              className="border border-gray-200 rounded-xl px-3 py-2"
              required
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-[#1b7dae] hover:bg-[#145d82] text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm vào Flash Sale</span>
          </button>
        </form>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl p-8 text-center text-gray-400">
          Đang tải chiến dịch Flash Sale...
        </div>
      ) : (
        campaigns.map((camp) => (
          <div
            key={camp.id}
            className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-gray-900">{camp.title}</h4>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                      camp.isLiveNow
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {camp.isLiveNow
                      ? "Đang diễn ra"
                      : camp.isActive
                      ? "Ngoài khung giờ"
                      : "Đã tắt"}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  Từ {new Date(camp.startTime).toLocaleString("vi-VN")} đến{" "}
                  {new Date(camp.endTime).toLocaleString("vi-VN")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleToggleCampaign(camp)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer border ${
                  camp.isActive
                    ? "border-amber-200 bg-amber-50 text-amber-700"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700"
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                <span>{camp.isActive ? "Tạm dừng" : "Kích hoạt"}</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                  <tr>
                    <th className="py-2 px-3">Sản phẩm</th>
                    <th className="py-2 px-3">Lô gắn (NSX-HSD)</th>
                    <th className="py-2 px-3">Giá gốc</th>
                    <th className="py-2 px-3">Giá Sale</th>
                    <th className="py-2 px-3">Giảm</th>
                    <th className="py-2 px-3">Đã bán / Suất</th>
                    <th className="py-2 px-3 text-right">Xóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {camp.items.map((item) => (
                    <tr key={item.flashSaleItemId}>
                      <td className="py-2.5 px-3 font-medium text-gray-800">
                        {item.name}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-gray-600">
                        {item.batchCode ?? "—"}
                      </td>
                      <td className="py-2.5 px-3 text-gray-400 line-through">
                        {formatVnd(item.originalPrice)}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-[#df4c00]">
                        {formatVnd(item.salePrice)}
                      </td>
                      <td className="py-2.5 px-3 text-[#ff424e] font-bold">
                        -{item.discountPercent}%
                      </td>
                      <td className="py-2.5 px-3">
                        {item.soldCount} / {item.stockLimit}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => void handleDeleteItem(item.flashSaleItemId)}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {camp.items.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-4 text-center text-gray-400 text-xs">
                        Chưa có sản phẩm trong chiến dịch này.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
