"use client";

import React from "react";
import Link from "next/link";
import { Flame, Heart, ShoppingCart } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatVnd } from "@/lib/vietnamese";
import { Product } from "@/data/mockData";

export function ProductCard({
  product,
  showProgressBar = false,
}: {
  product: Product;
  showProgressBar?: boolean;
}) {
  const { addToCart, toggleWishlist, wishlist } = useCart();
  const isFavorited = wishlist.includes(product.id);
  const href = product.slug ? `/products/${product.slug}` : `/products/${product.id}`;
  const outOfStock =
    typeof product.sellableStock === "number" && product.sellableStock <= 0;

  const percentSold =
    product.soldCount && product.totalStock
      ? Math.min(100, Math.round((product.soldCount / product.totalStock) * 100))
      : 60;

  return (
    <div className="bg-white rounded-[15px] p-3 flex flex-col justify-between border border-gray-100 hover:border-[#1b7dae]/40 hover:shadow-md transition-all group relative">
      {product.discountPercent ? (
        <div className="absolute top-2 left-2 bg-[#ff424e] text-white text-[10px] font-bold px-2 py-0.5 rounded-full z-10">
          -{product.discountPercent}%
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => toggleWishlist(product.id)}
        aria-label="Yêu thích"
        className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/90 shadow-xs flex items-center justify-center text-gray-400 hover:text-rose-500 transition-colors z-10 cursor-pointer"
      >
        <Heart
          className={`w-3.5 h-3.5 ${isFavorited ? "fill-rose-500 text-rose-500" : ""}`}
        />
      </button>

      <Link
        href={href}
        className="relative aspect-square w-full mb-3 overflow-hidden flex items-center justify-center bg-gray-50/50 rounded-lg"
      >
        <img
          src={product.image}
          alt={product.name}
          className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
        />
      </Link>

      <div className="space-y-1.5 flex-1 flex flex-col justify-between">
        <div>
          {product.category && (
            <div className="text-[10px] text-gray-400 truncate mb-0.5">
              {product.category}
            </div>
          )}
          <Link href={href}>
            <h4 className="text-xs sm:text-sm font-medium text-gray-800 line-clamp-2 hover:text-[#1b7dae] transition-colors leading-snug">
              {product.name}
            </h4>
          </Link>
        </div>

        <div className="space-y-1.5 pt-1">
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

          {showProgressBar ? (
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
          ) : null}

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => addToCart(product)}
            className={`w-full py-1.5 px-2 text-xs font-medium rounded-lg flex items-center justify-center gap-1 transition-colors ${
              outOfStock
                ? "bg-gray-200 text-gray-500 cursor-not-allowed"
                : "bg-[#1b7dae] hover:bg-[#145d82] text-white cursor-pointer"
            }`}
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>{outOfStock ? "Tạm hết hàng" : "Chọn mua"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
