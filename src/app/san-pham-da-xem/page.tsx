"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { CartProvider } from "@/context/CartContext";
import { useStore } from "@/context/StoreContext";
import { productHref } from "@/lib/store/storefront-products";
import { TopHeader } from "@/components/bachhoanhungoc/TopHeader";
import { Header } from "@/components/bachhoanhungoc/Header";
import { Navbar } from "@/components/bachhoanhungoc/Navbar";
import { Footer } from "@/components/bachhoanhungoc/Footer";
import { FloatingWidgets } from "@/components/bachhoanhungoc/FloatingWidgets";
import { MobileNav } from "@/components/bachhoanhungoc/MobileNav";

export default function RecentlyViewedPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { products, recent, activityError, session } = useStore();
  const viewed = recent.flatMap((id) => products.find((product) => product.id === id) ?? []);
  return <CartProvider>
    <TopHeader />
    <Header onToggleMobileMenu={() => setMenuOpen(true)} />
    <Navbar />
    <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8">
      <h1 className="mb-5 text-xl font-bold text-[#212b36] sm:text-2xl">Sản phẩm đã xem</h1>
      {activityError ? <p role="alert" className="text-red-700">{activityError}</p>
        : session.status === "loading" ? <p role="status">Đang tải…</p>
        : viewed.length === 0 ? <div className="space-y-2">
          <p className="text-sm text-gray-600">Bạn chưa xem sản phẩm nào.</p>
          <Link className="text-sm font-semibold text-[#1b7dae]" href="/collections/all">Xem sản phẩm</Link>
        </div>
        : <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {viewed.map((product) => <li key={product.id} className="rounded-xl border border-gray-100 p-3">
            <Link href={productHref(product)} className="block space-y-2 text-sm hover:text-[#1b7dae]">
              <Image unoptimized src={product.image} alt="" width={160} height={160} className="aspect-square w-full object-contain" />
              <h2 className="font-medium">{product.name}</h2>
              <p className="font-semibold text-[#df4c00]">{product.price.toLocaleString("vi-VN")} ₫</p>
            </Link>
          </li>)}
        </ul>}
    </main>
    <Footer />
    <FloatingWidgets />
    <MobileNav isMobileMenuOpen={menuOpen} setIsMobileMenuOpen={setMenuOpen} />
  </CartProvider>;
}
