"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ChevronRight,
  Phone,
  Heart,
  Truck,
  ShieldCheck,
  RotateCcw,
  Plus,
  Minus,
  ShoppingCart,
  Check,
  Flame,
  CalendarClock,
} from "lucide-react";
import { CartProvider, useCart } from "@/context/CartContext";
import { TopHeader } from "@/components/bachhoanhungoc/TopHeader";
import { Header } from "@/components/bachhoanhungoc/Header";
import { Navbar } from "@/components/bachhoanhungoc/Navbar";
import { Footer } from "@/components/bachhoanhungoc/Footer";
import { FloatingWidgets } from "@/components/bachhoanhungoc/FloatingWidgets";
import { MobileNav } from "@/components/bachhoanhungoc/MobileNav";
import { ProductCard } from "@/components/bachhoanhungoc/ProductCard";
import { ProductDTO } from "@/types/catalog";
import { formatVnd } from "@/lib/vietnamese";

interface ProductDetailPayload {
  product: ProductDTO;
  relatedProducts: ProductDTO[];
}

export default function ProductDetailPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <CartProvider>
      <ProductDetailContent
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
      />
    </CartProvider>
  );
}

function ProductDetailContent({
  mobileMenuOpen,
  setMobileMenuOpen,
}: {
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
}) {
  const params = useParams();
  const slug = (params?.slug as string) || "mi-hao-hao-goi";
  const { addToCart, toggleWishlist, wishlist } = useCart();

  const [detail, setDetail] = useState<ProductDetailPayload | null>(null);
  const [loadedSlug, setLoadedSlug] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const loading = loadedSlug !== slug;

  useEffect(() => {
    let active = true;

    fetch(`/api/products/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || !data?.success) {
          throw new Error(data?.error || "Không tìm thấy sản phẩm");
        }
        return data as ProductDetailPayload;
      })
      .then((data) => {
        if (active) {
          setErrorMsg(null);
          setDetail(data);
        }
      })
      .catch((err) => {
        if (active) {
          setDetail(null);
          setErrorMsg(err instanceof Error ? err.message : "Lỗi tải sản phẩm");
        }
      })
      .finally(() => {
        if (active) setLoadedSlug(slug);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const product = detail?.product;
  const isFavorited = product ? wishlist.includes(product.id) : false;

  const handleBuy = () => {
    if (!product) return;
    addToCart(product, quantity);
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const formatDateVi = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString("vi-VN") : "Đang cập nhật";

  return (
    <div className="min-h-screen bg-white text-[#141414] font-sans antialiased pb-14 lg:pb-0">
      <TopHeader />
      <Header onToggleMobileMenu={() => setMobileMenuOpen(true)} />
      <Navbar />

      <div className="bg-[#f7f8fa] py-3 border-b border-gray-100">
        <div className="max-w-[1200px] mx-auto px-4 flex items-center gap-2 text-xs sm:text-sm text-gray-500">
          <Link href="/" className="hover:text-[#1b7dae] transition-colors">
            Trang chủ
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link
            href={product ? `/${product.categorySlug}` : "/collections/all"}
            className="hover:text-[#1b7dae] transition-colors"
          >
            {product?.category ?? "Sản phẩm"}
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-[#1b7dae] font-semibold line-clamp-1">
            {product?.name ?? slug}
          </span>
        </div>
      </div>

      <main className="max-w-[1200px] mx-auto px-4 py-8">
        {loading ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-8 h-96 animate-pulse" />
        ) : errorMsg || !product ? (
          <div className="text-center py-16 bg-gray-50 rounded-2xl space-y-3">
            <h1 className="text-xl font-bold text-gray-800">
              {errorMsg || "Không tìm thấy sản phẩm"}
            </h1>
            <Link
              href="/collections/all"
              className="inline-block px-5 py-2.5 bg-[#1b7dae] text-white text-sm font-semibold rounded-xl"
            >
              Quay lại danh sách sản phẩm
            </Link>
          </div>
        ) : (
          <>
            <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-5 md:p-8 grid grid-cols-1 md:grid-cols-12 gap-8">
              <div className="md:col-span-5 flex flex-col items-center">
                <div className="w-full aspect-square bg-[#fbfcfd] rounded-2xl border border-gray-100 p-6 flex items-center justify-center overflow-hidden relative">
                  {product.isFlashSale && (
                    <div className="absolute top-3 left-3 bg-[#ff424e] text-white text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1 shadow-xs">
                      <Flame className="w-3.5 h-3.5 fill-yellow-300 text-yellow-300" />
                      <span>FLASH SALE</span>
                    </div>
                  )}
                  <img
                    src={product.image}
                    alt={product.name}
                    className="max-h-full max-w-full object-contain hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="flex items-center gap-3 mt-4">
                  {product.images.map((imgUrl, idx) => (
                    <div
                      key={idx}
                      className="w-16 h-16 rounded-xl border-2 border-[#1b7dae] p-1 bg-white"
                    >
                      <img
                        src={imgUrl}
                        alt={`${product.name} ${idx + 1}`}
                        className="w-full h-full object-contain"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="md:col-span-7 space-y-4">
                <div className="border-b border-gray-100 pb-3">
                  <h1 className="text-xl sm:text-2xl font-bold text-[#212b36] mb-2 leading-tight">
                    {product.name}
                  </h1>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
                    <div>
                      Thương hiệu:{" "}
                      <strong className="text-gray-800">
                        {product.brand ?? "Bách Hóa Như Ngọc"}
                      </strong>
                    </div>
                    <div>|</div>
                    <div>
                      Mã SKU: <strong className="text-gray-800">{product.sku}</strong>
                    </div>
                    <div>|</div>
                    <div>
                      Đơn vị: <strong className="text-gray-800">{product.unit}</strong>
                    </div>
                    <div>|</div>
                    <div>
                      Tồn kho:{" "}
                      {product.sellableStock > 0 ? (
                        <span className="text-emerald-600 font-semibold">
                          Còn {product.sellableStock} {product.unit.toLowerCase()}
                        </span>
                      ) : (
                        <span className="text-rose-600 font-semibold">Tạm hết hàng</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="bg-orange-50/50 p-4 rounded-xl flex items-baseline gap-3 flex-wrap">
                  <span className="text-2xl sm:text-3xl font-extrabold text-[#df4c00]">
                    {formatVnd(product.price)}
                  </span>
                  {product.originalPrice && product.originalPrice > product.price && (
                    <span className="text-sm text-gray-400 line-through">
                      {formatVnd(product.originalPrice)}
                    </span>
                  )}
                  {product.discountPercent > 0 && (
                    <span className="bg-[#ff424e] text-white text-xs font-bold px-2 py-0.5 rounded-full">
                      -{product.discountPercent}%
                    </span>
                  )}
                </div>

                {product.nextFefoBatch && (
                  <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-start gap-3 text-xs">
                    <CalendarClock className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <div className="font-semibold text-emerald-900">
                        Lô hàng xuất kho hiện tại (FEFO):{" "}
                        <span className="font-mono">{product.nextFefoBatch.batchCode}</span>
                      </div>
                      <div className="text-emerald-800 flex flex-wrap gap-3">
                        <span>
                          NSX: <strong>{formatDateVi(product.nextFefoBatch.manufactureDate)}</strong>
                        </span>
                        <span>
                          HSD: <strong>{formatDateVi(product.nextFefoBatch.expiryDate)}</strong>
                        </span>
                        {product.nextFefoBatch.daysLeft !== null && (
                          <span>
                            Còn{" "}
                            <strong
                              className={
                                product.nextFefoBatch.daysLeft <= 30
                                  ? "text-amber-700"
                                  : "text-emerald-700"
                              }
                            >
                              {product.nextFefoBatch.daysLeft} ngày
                            </strong>{" "}
                            sử dụng
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-2 pt-1">
                  <label className="text-xs font-bold text-gray-700 uppercase">
                    Số lượng ({product.unit}):
                  </label>
                  <div className="flex items-center border border-gray-200 rounded-xl w-32 bg-gray-50/50 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="w-10 h-10 flex items-center justify-center text-gray-600 hover:bg-gray-200 transition-colors cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="flex-1 text-center font-bold text-sm">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((q) =>
                          product.sellableStock > 0
                            ? Math.min(product.sellableStock, q + 1)
                            : q + 1
                        )
                      }
                      className="w-10 h-10 flex items-center justify-center text-gray-600 hover:bg-gray-200 transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-3">
                  <button
                    type="button"
                    disabled={product.sellableStock <= 0}
                    onClick={handleBuy}
                    className={`flex-1 py-3.5 px-6 font-bold rounded-xl text-sm transition-all shadow-md flex items-center justify-center gap-2 ${
                      product.sellableStock <= 0
                        ? "bg-gray-300 text-gray-600 cursor-not-allowed"
                        : "bg-[#ff424e] hover:bg-[#df323d] text-white cursor-pointer"
                    }`}
                  >
                    {added ? (
                      <>
                        <Check className="w-5 h-5" />
                        <span>Đã thêm vào giỏ!</span>
                      </>
                    ) : (
                      <>
                        <ShoppingCart className="w-5 h-5" />
                        <span>
                          {product.sellableStock <= 0 ? "TẠM HẾT HÀNG" : "ĐẶT MUA NGAY"}
                        </span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleWishlist(product.id)}
                    className={`px-4 py-3.5 border rounded-xl flex items-center justify-center gap-2 text-sm font-semibold transition-colors cursor-pointer ${
                      isFavorited
                        ? "border-rose-300 bg-rose-50 text-rose-600"
                        : "border-gray-200 text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isFavorited ? "fill-rose-500" : ""}`} />
                    <span>{isFavorited ? "Đã thích" : "Yêu thích"}</span>
                  </button>
                </div>

                <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-100 flex items-center gap-3 text-xs sm:text-sm">
                  <div className="w-8 h-8 rounded-full bg-[#1b7dae] text-white flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div>
                    Gọi{" "}
                    <a href="tel:02733867999" className="font-bold text-[#1b7dae]">
                      02733867999
                    </a>{" "}
                    để được tư vấn mua hàng trực tiếp &amp; giao hàng trong 48h!
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 text-center text-xs text-gray-600">
                  <div className="p-2.5 rounded-lg bg-gray-50 flex flex-col items-center gap-1">
                    <Truck className="w-4 h-4 text-[#1b7dae]" />
                    <span>Giao hàng nhanh</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-gray-50 flex flex-col items-center gap-1">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Hàng chính hãng</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-gray-50 flex flex-col items-center gap-1">
                    <RotateCcw className="w-4 h-4 text-amber-600" />
                    <span>Đổi trả 7 ngày</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 bg-white rounded-2xl border border-gray-100 shadow-xs p-6 md:p-8 grid grid-cols-1 md:grid-cols-12 gap-8">
              <div className="md:col-span-7 space-y-3 text-sm text-gray-700 leading-relaxed">
                <h2 className="text-lg font-bold text-[#212b36] border-b border-gray-200 pb-3 mb-4">
                  Mô tả sản phẩm
                </h2>
                <p>
                  {product.description ||
                    product.shortDescription ||
                    `${product.name} được phân phối chính hãng tại Bách Hóa Tổng Hợp Như Ngọc, kiểm soát chặt chẽ ngày sản xuất và hạn sử dụng theo từng lô hàng.`}
                </p>
              </div>
              <div className="md:col-span-5">
                <h3 className="text-lg font-bold text-[#212b36] border-b border-gray-200 pb-3 mb-4">
                  Thông tin chi tiết
                </h3>
                <dl className="divide-y divide-gray-100 text-sm">
                  <div className="py-2 flex justify-between gap-4">
                    <dt className="text-gray-500">Danh mục</dt>
                    <dd className="font-medium text-gray-800">{product.category}</dd>
                  </div>
                  <div className="py-2 flex justify-between gap-4">
                    <dt className="text-gray-500">Thương hiệu</dt>
                    <dd className="font-medium text-gray-800">{product.brand ?? "Chính hãng"}</dd>
                  </div>
                  <div className="py-2 flex justify-between gap-4">
                    <dt className="text-gray-500">Đơn vị tính</dt>
                    <dd className="font-medium text-gray-800">{product.unit}</dd>
                  </div>
                  <div className="py-2 flex justify-between gap-4">
                    <dt className="text-gray-500">Đã bán</dt>
                    <dd className="font-medium text-gray-800">{product.soldCount}</dd>
                  </div>
                </dl>
              </div>
            </div>

            {detail.relatedProducts.length > 0 && (
              <div className="mt-8">
                <h2 className="text-xl font-bold text-[#212b36] mb-4">
                  Sản phẩm cùng loại
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                  {detail.relatedProducts.map((p) => (
                    <ProductCard key={p.id} product={p} showProgressBar={p.isFlashSale} />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>

      <Footer />
      <FloatingWidgets />
      <MobileNav
        isMobileMenuOpen={mobileMenuOpen}
        setIsMobileMenuOpen={setMobileMenuOpen}
      />
    </div>
  );
}
