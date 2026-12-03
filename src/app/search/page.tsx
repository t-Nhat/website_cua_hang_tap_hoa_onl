"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronRight, Search as SearchIcon } from "lucide-react";
import { CartProvider } from "@/context/CartContext";
import { TopHeader } from "@/components/bachhoanhungoc/TopHeader";
import { Header } from "@/components/bachhoanhungoc/Header";
import { Navbar } from "@/components/bachhoanhungoc/Navbar";
import { Footer } from "@/components/bachhoanhungoc/Footer";
import { FloatingWidgets } from "@/components/bachhoanhungoc/FloatingWidgets";
import { MobileNav } from "@/components/bachhoanhungoc/MobileNav";
import { ProductCard } from "@/components/bachhoanhungoc/ProductCard";
import { ProductDTO } from "@/types/catalog";

export default function SearchPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <CartProvider>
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
            <span className="text-[#1b7dae] font-semibold">Tìm kiếm</span>
          </div>
        </div>

        <Suspense fallback={<div className="text-center py-20">Đang tải...</div>}>
          <SearchContent />
        </Suspense>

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

function SearchContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryParam = searchParams.get("query") || searchParams.get("q") || "";
  const [keyword, setKeyword] = useState(queryParam);
  const [sortBy, setSortBy] = useState("default");
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setKeyword(queryParam);
  }, [queryParam]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      const params = new URLSearchParams();
      if (keyword.trim()) params.set("q", keyword.trim());
      if (sortBy !== "default") params.set("sort", sortBy);
      params.set("limit", "40");

      fetch(`/api/products?${params.toString()}`)
        .then((res) => res.json())
        .then((data) => {
          if (active && data?.success) {
            setProducts(data.products ?? []);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [keyword, sortBy]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.replace(
      keyword.trim()
        ? `/search?query=${encodeURIComponent(keyword.trim())}`
        : "/search"
    );
  };

  return (
    <main className="max-w-[1200px] mx-auto px-4 py-8 md:py-10">
      <div className="max-w-xl mx-auto mb-8 text-center space-y-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#212b36]">
          Tìm kiếm sản phẩm
        </h1>
        <form
          onSubmit={handleSubmit}
          className="flex items-center border-2 border-[#1b7dae] rounded-full overflow-hidden bg-white shadow-xs"
        >
          <input
            type="text"
            placeholder="Nhập tên sản phẩm, mã SKU hoặc thương hiệu..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="w-full px-5 py-2.5 text-sm text-gray-800 focus:outline-hidden"
          />
          <button
            type="submit"
            className="bg-[#1b7dae] text-white px-6 py-3 hover:bg-[#145d82] transition-colors flex items-center justify-center cursor-pointer"
          >
            <SearchIcon className="w-4 h-4" />
          </button>
        </form>
      </div>

      <div className="mb-6 pb-3 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-gray-600">
          {keyword.trim() ? (
            <>
              Tìm thấy <strong className="text-[#1b7dae]">{products.length}</strong> kết quả
              cho từ khóa &quot;<strong>{keyword}</strong>&quot;
            </>
          ) : (
            <>Tất cả sản phẩm gợi ý ({products.length})</>
          )}
        </p>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-xs sm:text-sm text-gray-700 focus:outline-hidden focus:border-[#1b7dae]"
        >
          <option value="default">Sắp xếp: Mặc định</option>
          <option value="best-seller">Bán chạy nhất</option>
          <option value="price-asc">Giá: Thấp đến cao</option>
          <option value="price-desc">Giá: Cao đến thấp</option>
          <option value="name-asc">Tên: A-Z</option>
        </select>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="bg-gray-50 rounded-xl h-68 animate-pulse border border-gray-100"
            />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="text-center py-16 bg-gray-50 rounded-2xl">
          <p className="text-gray-500 text-sm">
            Rất tiếc, không tìm thấy sản phẩm nào phù hợp với &quot;{keyword}&quot;.
          </p>
          <p className="text-xs text-gray-400 mt-1">
            Vui lòng thử lại với từ khóa khác (ví dụ: mì, sữa, milo, gạo ST25, bánh...)
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} showProgressBar={p.isFlashSale} />
          ))}
        </div>
      )}
    </main>
  );
}
