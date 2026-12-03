"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { Product } from "@/data/mockData";
import { formatVnd } from "@/lib/vietnamese";

const TABS = [
  { id: "thuc-pham-kho", label: "Thực phẩm khô" },
  { id: "do-uong", label: "Đồ uống" },
  { id: "banh-keo-snack", label: "Bánh kẹo - Snack" },
  { id: "gia-vi", label: "Gia vị" },
];

export function ProductTabsSection() {
  const [activeTab, setActiveTab] = useState("thuc-pham-kho");
  const [productsByTab, setProductsByTab] = useState<Record<string, Product[]>>({});
  const { addToCart } = useCart();
  const loading = !(activeTab in productsByTab);

  useEffect(() => {
    let active = true;
    fetch(`/api/products?category=${encodeURIComponent(activeTab)}&limit=8`)
      .then((res) => res.json())
      .then((data) => {
        if (active && data?.success) {
          setProductsByTab((prev) => ({ ...prev, [activeTab]: data.products ?? [] }));
        }
      })
      .catch(() => {
        if (active) {
          setProductsByTab((prev) => ({ ...prev, [activeTab]: prev[activeTab] ?? [] }));
        }
      });
    return () => {
      active = false;
    };
  }, [activeTab]);

  const currentProducts = productsByTab[activeTab] ?? [];

  return (
    <section className="mt-8 bg-[#f4f5f9] py-8 rounded-[15px]">
      <div className="max-w-[1200px] mx-auto px-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <h2 className="text-xl sm:text-[22px] font-bold text-[#212b36]">
            Tất cả sản phẩm
          </h2>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
            {TABS.map((tab) => (
              <button
                type="button"
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`text-xs sm:text-sm px-4 py-2 rounded-lg font-medium whitespace-nowrap transition-all cursor-pointer ${
                  activeTab === tab.id
                    ? "bg-[#1b7dae] text-white shadow-xs"
                    : "bg-white text-gray-700 hover:bg-gray-100 border border-gray-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
          <div className="hidden sm:block md:col-span-3 rounded-[15px] overflow-hidden shadow-xs">
            <Link
              href="/collections/all"
              className="block h-full group relative overflow-hidden"
            >
              <img
                src="https://bizweb.dktcdn.net/100/468/279/themes/881366/assets/wolf_module_product_banner.jpg?1724383668661"
                alt="Banner Tất cả sản phẩm"
                className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
              />
            </Link>
          </div>

          <div className="md:col-span-9">
            {loading && currentProducts.length === 0 ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="bg-white rounded-[15px] p-3 h-64 animate-pulse border border-gray-100"
                  />
                ))}
              </div>
            ) : currentProducts.length === 0 ? (
              <div className="bg-white rounded-[15px] p-8 text-center text-sm text-gray-500">
                Chưa có sản phẩm trong nhóm này.{" "}
                <Link href="/collections/all" className="text-[#1b7dae] underline">
                  Xem tất cả sản phẩm
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {currentProducts.map((prod) => {
                  const href = prod.slug ? `/products/${prod.slug}` : `/products/${prod.id}`;
                  return (
                    <div
                      key={prod.id}
                      className="bg-white rounded-[15px] p-3 flex flex-col justify-between hover:shadow-lg transition-all group relative border border-gray-100"
                    >
                      {prod.discountPercent ? (
                        <span className="absolute top-2 left-2 bg-[#ff424e] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full z-10">
                          -{prod.discountPercent}%
                        </span>
                      ) : null}

                      <Link
                        href={href}
                        className="relative aspect-square w-full mb-2 overflow-hidden flex items-center justify-center"
                      >
                        <img
                          src={prod.image}
                          alt={prod.name}
                          className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
                        />
                      </Link>

                      <div className="space-y-1.5 flex-1 flex flex-col justify-between">
                        <Link href={href}>
                          <h4 className="text-xs sm:text-sm font-medium text-gray-800 line-clamp-2 hover:text-[#1b7dae] transition-colors leading-snug">
                            {prod.name}
                          </h4>
                        </Link>

                        <div className="flex items-baseline gap-1.5 flex-wrap">
                          <span className="text-sm font-bold text-[#df4c00]">
                            {formatVnd(prod.price)}
                          </span>
                          {prod.originalPrice && prod.originalPrice > prod.price ? (
                            <span className="text-xs text-gray-400 line-through">
                              {formatVnd(prod.originalPrice)}
                            </span>
                          ) : null}
                        </div>

                        <button
                          type="button"
                          onClick={() => addToCart(prod)}
                          className="mt-2 w-full py-1.5 px-2 bg-[#1b7dae] hover:bg-[#145d82] text-white text-xs font-medium rounded-lg flex items-center justify-center gap-1 transition-colors cursor-pointer"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" />
                          <span>Chọn mua</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
