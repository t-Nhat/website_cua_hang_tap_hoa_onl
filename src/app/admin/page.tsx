"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Flame,
  PackageCheck,
  ShoppingBag,
} from "lucide-react";
import { InventoryPanel } from "@/components/admin/InventoryPanel";
import { FlashSaleAdminPanel } from "@/components/admin/FlashSaleAdminPanel";
import { ProductsAdminPanel } from "@/components/admin/ProductsAdminPanel";
import { HealthCheckPanel } from "@/components/admin/HealthCheckPanel";

type AdminTab = "inventory" | "flash-sale" | "products" | "health";

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState<AdminTab>("inventory");

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    {
      id: "inventory",
      label: "Kho & NSX–HSD",
      icon: <PackageCheck className="w-4 h-4" />,
    },
    {
      id: "flash-sale",
      label: "Flash Sale",
      icon: <Flame className="w-4 h-4" />,
    },
    {
      id: "products",
      label: "Sản phẩm & Danh mục",
      icon: <ShoppingBag className="w-4 h-4" />,
    },
    {
      id: "health",
      label: "Health-check Hệ thống",
      icon: <Activity className="w-4 h-4" />,
    },
  ];

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-[#141414]">
      {/* Top Admin Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-30">
        <div className="max-w-[1280px] mx-auto px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#1b7dae] bg-gray-100 hover:bg-blue-50 px-3 py-1.5 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Về cửa hàng</span>
            </Link>
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold text-[#212b36]">
                Quản Trị Bách Hóa Như Ngọc
              </h1>
              <p className="text-xs text-gray-500">
                Quản lý Kho hàng (FEFO / NSX–HSD), Flash Sale, Sản phẩm &amp; Health-check
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            {tabs.map((tab) => (
              <button
                type="button"
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                  activeTab === tab.id
                    ? "bg-[#1b7dae] text-white shadow-xs"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-[1280px] mx-auto px-4 py-6">
        {activeTab === "inventory" && <InventoryPanel />}
        {activeTab === "flash-sale" && <FlashSaleAdminPanel />}
        {activeTab === "products" && <ProductsAdminPanel />}
        {activeTab === "health" && <HealthCheckPanel />}
      </main>
    </div>
  );
}
