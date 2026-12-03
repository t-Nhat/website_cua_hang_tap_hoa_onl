"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, ExternalLink } from "lucide-react";
import { formatVnd } from "@/lib/vietnamese";
import { BrandDTO, CategoryNodeDTO, ProductDTO } from "@/types/catalog";

export function ProductsAdminPanel() {
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [categories, setCategories] = useState<CategoryNodeDTO[]>([]);
  const [brands, setBrands] = useState<BrandDTO[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);

  const [name, setName] = useState("");
  const [price, setPrice] = useState("15000");
  const [costPrice, setCostPrice] = useState("11000");
  const [unit, setUnit] = useState("Gói");
  const [categoryId, setCategoryId] = useState("");
  const [brandId, setBrandId] = useState("");
  const [image, setImage] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, cRes] = await Promise.all([
        fetch(`/api/products?includeHidden=true&limit=100&q=${encodeURIComponent(q)}`),
        fetch("/api/categories"),
      ]);
      const pJson = await pRes.json();
      const cJson = await cRes.json();
      if (pJson?.success) setProducts(pJson.products ?? []);
      if (cJson?.success) {
        const cats: CategoryNodeDTO[] = cJson.categories ?? [];
        const brs: BrandDTO[] = cJson.brands ?? [];
        setCategories(cats);
        setBrands(brs);
        if (!categoryId && cats[0]) {
          setCategoryId(cats[0].children[0]?.id ?? cats[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [q, categoryId]);

  useEffect(() => {
    const t = setTimeout(() => void loadData(), 150);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        price: Number(price),
        costPrice: Number(costPrice),
        unit,
        categoryId: Number(categoryId),
        brandId: brandId ? Number(brandId) : null,
        image,
      }),
    });
    const json = await res.json();
    if (json?.success) {
      setName("");
      setShowAdd(false);
      void loadData();
    }
  };

  const toggleVisible = async (prod: ProductDTO) => {
    await fetch(`/api/admin/products/${prod.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isVisible: !prod.isVisible }),
    });
    void loadData();
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm sản phẩm theo tên, SKU..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-9 pr-3 py-1.5 border border-gray-200 rounded-lg text-sm w-72"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="px-4 py-2 rounded-xl bg-[#1b7dae] hover:bg-[#145d82] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm sản phẩm mới</span>
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleCreateProduct}
          className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm"
        >
          <input
            type="text"
            placeholder="Tên sản phẩm"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="sm:col-span-2 border border-gray-200 rounded-xl px-3 py-2"
            required
          />
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="border border-gray-200 rounded-xl px-3 py-2"
            required
          >
            {categories.map((parent) => (
              <optgroup key={parent.id} label={parent.name}>
                <option value={parent.id}>{parent.name} (Chung)</option>
                {parent.children.map((child) => (
                  <option key={child.id} value={child.id}>
                    {child.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <select
            value={brandId}
            onChange={(e) => setBrandId(e.target.value)}
            className="border border-gray-200 rounded-xl px-3 py-2"
          >
            <option value="">-- Thương hiệu (tùy chọn) --</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            placeholder="Giá bán (VNĐ)"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="border border-gray-200 rounded-xl px-3 py-2"
            required
          />
          <input
            type="number"
            min={0}
            placeholder="Giá vốn nhập (VNĐ)"
            value={costPrice}
            onChange={(e) => setCostPrice(e.target.value)}
            className="border border-gray-200 rounded-xl px-3 py-2"
          />
          <input
            type="text"
            placeholder="Đơn vị tính (Gói, Chai, Hộp)"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            className="border border-gray-200 rounded-xl px-3 py-2"
          />
          <input
            type="url"
            placeholder="URL hình ảnh (tùy chọn)"
            value={image}
            onChange={(e) => setImage(e.target.value)}
            className="border border-gray-200 rounded-xl px-3 py-2"
          />
          <button
            type="submit"
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl px-4 py-2 cursor-pointer"
          >
            Lưu sản phẩm
          </button>
        </form>
      )}

      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-gray-50 text-gray-600 border-b border-gray-200 text-xs uppercase">
              <tr>
                <th className="py-3 px-4">Sản phẩm</th>
                <th className="py-3 px-4">Danh mục / Hãng</th>
                <th className="py-3 px-4">Giá bán / Giá vốn</th>
                <th className="py-3 px-4">Tồn khả dụng</th>
                <th className="py-3 px-4">Lô FEFO gần nhất (HSD)</th>
                <th className="py-3 px-4">Hiển thị</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-gray-400">
                    Đang tải danh sách sản phẩm...
                  </td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={p.image}
                          alt={p.name}
                          className="w-9 h-9 rounded-lg object-contain bg-gray-50 border border-gray-100 shrink-0"
                        />
                        <div>
                          <Link
                            href={`/products/${p.slug}`}
                            className="font-semibold text-gray-900 hover:text-[#1b7dae] flex items-center gap-1"
                          >
                            <span className="line-clamp-1">{p.name}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </Link>
                          <div className="text-[11px] text-gray-400">{p.sku}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-600">
                      <div>{p.category}</div>
                      {p.brand && (
                        <div className="text-[11px] text-gray-400">{p.brand}</div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-[#df4c00]">{formatVnd(p.price)}</div>
                      <div className="text-[11px] text-gray-400">
                        Vốn: {formatVnd(p.costPrice)}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-semibold">
                      <span
                        className={
                          p.sellableStock <= 15 ? "text-rose-600" : "text-emerald-700"
                        }
                      >
                        {p.sellableStock} {p.unit}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {p.nextFefoBatch ? (
                        <div>
                          <span className="font-mono font-semibold">
                            {p.nextFefoBatch.batchCode}
                          </span>{" "}
                          —{" "}
                          {p.nextFefoBatch.expiryDate
                            ? new Date(p.nextFefoBatch.expiryDate).toLocaleDateString(
                                "vi-VN"
                              )
                            : "—"}
                        </div>
                      ) : (
                        <span className="text-gray-400">Chưa có lô khả dụng</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => void toggleVisible(p)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                          p.isVisible
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {p.isVisible ? "Đang bán" : "Tạm ẩn"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
