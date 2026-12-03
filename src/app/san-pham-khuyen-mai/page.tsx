"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Flame, Clock } from "lucide-react";
import { CartProvider } from "@/context/CartContext";
import { TopHeader } from "@/components/bachhoanhungoc/TopHeader";
import { Header } from "@/components/bachhoanhungoc/Header";
import { Navbar } from "@/components/bachhoanhungoc/Navbar";
import { Footer } from "@/components/bachhoanhungoc/Footer";
import { FloatingWidgets } from "@/components/bachhoanhungoc/FloatingWidgets";
import { MobileNav } from "@/components/bachhoanhungoc/MobileNav";
import { ProductCard } from "@/components/bachhoanhungoc/ProductCard";
import { Product } from "@/data/mockData";

interface CampaignDTO {
  id: string;
  title: string;
  description: string | null;
  startTime: string;
  endTime: string;
  isLiveNow: boolean;
  items: Array<Product & { slug: string; stockLimit: number; soldCount: number }>;
}

export default function FlashSalePage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <CartProvider>
      <div className="min-h-screen bg-[#f8f9fa] text-[#141414] font-sans antialiased pb-14 lg:pb-0">
        <TopHeader />
        <Header onToggleMobileMenu={() => setMobileMenuOpen(true)} />
        <Navbar />
        <FlashSaleContent />
        <Footer />
        <FloatingWidgets />
        <MobileNav
          isMobileMenuOpen={mobileMenuOpen}
          setIsMobileMenuOpen={setMobileMenuOpen}
        />
      </div>
    </CartProvider>
  );
}

function FlashSaleContent() {
  const [campaign, setCampaign] = useState<CampaignDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [timeLeft, setTimeLeft] = useState({ hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    fetch("/api/flash-sales")
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && data.activeCampaign) {
          setCampaign(data.activeCampaign);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!campaign?.endTime) return;
    const updateTimer = () => {
      const diff = Math.max(0, new Date(campaign.endTime).getTime() - Date.now());
      const totalSeconds = Math.floor(diff / 1000);
      setTimeLeft({
        hours: Math.floor(totalSeconds / 3600),
        minutes: Math.floor((totalSeconds % 3600) / 60),
        seconds: totalSeconds % 60,
      });
    };
    updateTimer();
    const id = setInterval(updateTimer, 1000);
    return () => clearInterval(id);
  }, [campaign?.endTime]);

  const pad = (n: number) => n.toString().padStart(2, "0");

  return (
    <>
      <div className="bg-white py-3 border-b border-gray-100">
        <div className="max-w-[1200px] mx-auto px-4 flex items-center gap-2 text-xs sm:text-sm text-gray-500">
          <Link href="/" className="hover:text-[#1b7dae] transition-colors">
            Trang chủ
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-[#ff424e] font-semibold">Flash Sale</span>
        </div>
      </div>

      <main className="max-w-[1200px] mx-auto px-4 py-8 space-y-6">
        <div className="bg-gradient-to-r from-[#ff463b] to-[#ff7b5f] rounded-2xl p-6 text-white flex flex-col md:flex-row items-center justify-between gap-4 shadow-md">
          <div className="space-y-1 text-center md:text-left">
            <div className="inline-flex items-center gap-1.5 bg-white/20 px-3 py-1 rounded-full text-xs font-bold">
              <Flame className="w-3.5 h-3.5 fill-yellow-300 text-yellow-300" />
              <span>CHƯƠNG TRÌNH FLASH SALE ĐANG DIỄN RA</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold">
              {campaign?.title ?? "Săn Sale đón lễ"}
            </h1>
            <p className="text-sm text-red-50">
              {campaign?.description ??
                "Ưu đãi số lượng có hạn - Cập nhật trực tiếp từ hệ thống kho Như Ngọc"}
            </p>
          </div>

          <div className="flex items-center gap-3 bg-black/15 px-4 py-3 rounded-xl">
            <Clock className="w-5 h-5 text-[#ffd400]" />
            <span className="text-xs sm:text-sm font-semibold">Kết thúc sau</span>
            <div className="flex items-center gap-1.5 font-bold text-black">
              <span className="bg-[#ffd400] px-2.5 py-1 rounded text-base">
                {pad(timeLeft.hours)}
              </span>
              <span className="text-white">:</span>
              <span className="bg-[#ffd400] px-2.5 py-1 rounded text-base">
                {pad(timeLeft.minutes)}
              </span>
              <span className="text-white">:</span>
              <span className="bg-[#ffd400] px-2.5 py-1 rounded text-base">
                {pad(timeLeft.seconds)}
              </span>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="bg-white rounded-xl h-72 animate-pulse" />
            ))}
          </div>
        ) : !campaign || campaign.items.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center space-y-3 border border-gray-100">
            <p className="text-gray-600 text-sm">
              Hiện chưa có sản phẩm Flash Sale nào đang mở bán.
            </p>
            <Link
              href="/collections/all"
              className="inline-block px-5 py-2 bg-[#1b7dae] text-white rounded-xl text-sm font-semibold"
            >
              Xem tất cả sản phẩm
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {campaign.items.map((prod) => (
              <ProductCard key={prod.id} product={prod} showProgressBar />
            ))}
          </div>
        )}
      </main>
    </>
  );
}
