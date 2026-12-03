"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Flame, ShoppingCart } from "lucide-react";
import { FLASH_SALE_PRODUCTS, Product } from "@/data/mockData";
import { useCart } from "@/context/CartContext";
import { formatVnd } from "@/lib/vietnamese";

interface FlashSaleApiCampaign {
  id: string;
  title: string;
  description: string | null;
  endTime: string;
  items: Array<Product & { slug: string; stockLimit: number; soldCount: number }>;
}

function calcTimeRemaining(endIso: string | null) {
  if (!endIso) return { hours: 14, minutes: 28, seconds: 54 };
  const diff = Math.max(0, new Date(endIso).getTime() - Date.now());
  const totalSeconds = Math.floor(diff / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { hours, minutes, seconds };
}

export function FlashSaleSection() {
  const { addToCart } = useCart();
  const [campaign, setCampaign] = useState<FlashSaleApiCampaign | null>(null);
  const [timeLeft, setTimeLeft] = useState({ hours: 14, minutes: 28, seconds: 54 });

  useEffect(() => {
    let active = true;
    fetch("/api/flash-sales")
      .then((res) => res.json())
      .then((data) => {
        if (active && data?.success && data.activeCampaign) {
          setCampaign(data.activeCampaign);
          setTimeLeft(calcTimeRemaining(data.activeCampaign.endTime));
        }
      })
      .catch(() => {
        // fallback to mock data
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      if (campaign?.endTime) {
        setTimeLeft(calcTimeRemaining(campaign.endTime));
      } else {
        setTimeLeft((prev) => {
          if (prev.seconds > 0) return { ...prev, seconds: prev.seconds - 1 };
          if (prev.minutes > 0) return { ...prev, minutes: 59, seconds: 59 };
          if (prev.hours > 0) return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
          return { hours: 24, minutes: 0, seconds: 0 };
        });
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [campaign?.endTime]);

  const items: Product[] =
    campaign && campaign.items.length > 0 ? campaign.items : FLASH_SALE_PRODUCTS;

  const formatNumber = (num: number) => num.toString().padStart(2, "0");

  return (
    <section className="mt-8">
      <div className="max-w-[1200px] mx-auto px-4">
        <div className="bg-[#ff685f] rounded-[15px] overflow-hidden shadow-md">
          {/* Section Header */}
          <div className="bg-[#ff463b] px-4 py-3 sm:px-6 sm:py-3.5 flex flex-col md:flex-row items-center justify-between gap-3 text-white">
            <div className="text-center md:text-left">
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight">
                <Link
                  href="/san-pham-khuyen-mai"
                  className="hover:text-[#ffe818] transition-colors"
                >
                  {campaign?.title ?? "Săn Sale đón lễ"}
                </Link>
              </h3>
              <p className="text-xs sm:text-sm text-red-100 font-normal mt-0.5">
                {campaign?.description ??
                  "Hàng ngàn sản phẩm bách hóa thiết yếu giảm giá sốc mỗi ngày"}
              </p>
            </div>

            {/* Countdown Timer */}
            <div className="flex items-center gap-3">
              <span className="text-xs sm:text-sm font-semibold text-white">
                Kết thúc sau
              </span>
              <div className="flex items-center gap-1.5 text-black font-bold">
                <div className="bg-[#ffd400] px-2 py-1 rounded text-center min-w-[32px]">
                  <span className="text-sm sm:text-base leading-none block">
                    {formatNumber(timeLeft.hours)}
                  </span>
                  <span className="text-[9px] font-normal block text-gray-800">Giờ</span>
                </div>
                <span className="text-[#ffd400] font-bold text-lg">:</span>
                <div className="bg-[#ffd400] px-2 py-1 rounded text-center min-w-[32px]">
                  <span className="text-sm sm:text-base leading-none block">
                    {formatNumber(timeLeft.minutes)}
                  </span>
                  <span className="text-[9px] font-normal block text-gray-800">Phút</span>
                </div>
                <span className="text-[#ffd400] font-bold text-lg">:</span>
                <div className="bg-[#ffd400] px-2 py-1 rounded text-center min-w-[32px]">
                  <span className="text-sm sm:text-base leading-none block">
                    {formatNumber(timeLeft.seconds)}
                  </span>
                  <span className="text-[9px] font-normal block text-gray-800">Giây</span>
                </div>
              </div>
              <Link
                href="/san-pham-khuyen-mai"
                className="hidden sm:inline-block text-xs font-semibold bg-white/20 hover:bg-white hover:text-[#ff463b] text-white px-3 py-1.5 rounded-full transition-colors"
              >
                Xem tất cả
              </Link>
            </div>
          </div>

          {/* Products Grid */}
          <div className="p-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
            {items.slice(0, 5).map((product) => {
              const percentSold =
                product.soldCount && product.totalStock
                  ? Math.min(100, Math.round((product.soldCount / product.totalStock) * 100))
                  : 60;
              const productHref = product.slug
                ? `/products/${product.slug}`
                : `/products/${product.id}`;

              return (
                <div
                  key={product.id}
                  className="bg-white rounded-[15px] p-3 flex flex-col justify-between hover:shadow-lg transition-shadow group relative"
                >
                  {product.discountPercent ? (
                    <div className="absolute top-2 left-2 bg-[#ff424e] text-white text-[10px] font-bold px-2 py-0.5 rounded-full z-10">
                      -{product.discountPercent}%
                    </div>
                  ) : null}

                  <Link
                    href={productHref}
                    className="relative aspect-square w-full mb-2 overflow-hidden flex items-center justify-center"
                  >
                    <img
                      src={product.image}
                      alt={product.name}
                      className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
                    />
                  </Link>

                  <div className="space-y-1.5 flex-1 flex flex-col justify-between">
                    <Link href={productHref}>
                      <h4 className="text-xs sm:text-sm font-medium text-gray-800 line-clamp-2 hover:text-[#1b7dae] transition-colors leading-snug">
                        {product.name}
                      </h4>
                    </Link>

                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      <span className="text-sm sm:text-base font-bold text-[#df4c00]">
                        {formatVnd(product.price)}
                      </span>
                      {product.originalPrice && product.originalPrice > product.price ? (
                        <span className="text-xs text-gray-400 line-through">
                          {formatVnd(product.originalPrice)}
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-2">
                      <div className="bg-[#ffaaaf] h-4 rounded-full relative overflow-hidden flex items-center">
                        <div
                          className="bg-[#ff424e] h-full absolute left-0 top-0 transition-all duration-500 rounded-full"
                          style={{ width: `${percentSold}%` }}
                        />
                        <div className="relative z-10 w-full flex items-center justify-center text-[10px] text-white font-semibold">
                          <Flame className="w-3 h-3 mr-0.5 fill-yellow-300 text-yellow-300" />
                          <span>Đã bán {product.soldCount ?? 0}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => addToCart(product)}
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
        </div>
      </div>
    </section>
  );
}
