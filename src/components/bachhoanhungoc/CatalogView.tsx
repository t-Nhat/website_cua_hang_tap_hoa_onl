"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Filter, ArrowUpDown, Tag, Layers } from "lucide-react";
import { CartProvider } from "@/context/CartContext";
import { TopHeader } from "@/components/bachhoanhungoc/TopHeader";
import { Header } from "@/components/bachhoanhungoc/Header";
import { Navbar } from "@/components/bachhoanhungoc/Navbar";
import { Footer } from "@/components/bachhoanhungoc/Footer";
import { FloatingWidgets } from "@/components/bachhoanhungoc/FloatingWidgets";
import { MobileNav } from "@/components/bachhoanhungoc/MobileNav";
import { ProductCard } from "@/components/bachhoanhungoc/ProductCard";
import { BrandDTO, CategoryNodeDTO, ProductDTO } from "@/types/catalog";

interface CatalogViewProps {
  initialCategorySlug?: string;
  initialBrandSlug?: string;
  pageTitle?: string;
}

export function CatalogView(props: CatalogViewProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <CartProvider>
      <div className="min-h-screen bg-white text-[#141414] font-sans antialiased pb-14 lg:pb-0">
        <TopHeader />
        <Header onToggleMobileMenu={() => setMobileMenuOpen(true)} />
        <Navbar />
        <CatalogContent
          key={`${props.initialCategorySlug ?? "all"}-${props.initialBrandSlug ?? "all"}`}
          {...props}
        />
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

function CatalogContent({
  initialCategorySlug = "all",
  initialBrandSlug = "all",
  pageTitle = "Tất cả sản phẩm",
}: CatalogViewProps) {
  const [categories, setCategories] = useState<CategoryNodeDTO[]>([]);
  const [brands, setBrands] = useState<BrandDTO[]>([]);
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [loadedQuery, setLoadedQuery] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategorySlug);
  const [selectedBrand, setSelectedBrand] = useState<string>(initialBrandSlug);
  const [priceRange, setPriceRange] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("default");
  const [flashSaleOnly, setFlashSaleOnly] = useState<boolean>(false);

  const params = new URLSearchParams();
  if (selectedCategory && selectedCategory !== "all") {
    params.set("category", selectedCategory);
  }
  if (selectedBrand && selectedBrand !== "all") {
    params.set("brand", selectedBrand);
  }
  if (priceRange !== "all") {
    params.set("priceRange", priceRange);
  }
  if (sortBy !== "default") {
    params.set("sort", sortBy);
  }
  if (flashSaleOnly) {
    params.set("flashSale", "true");
  }
  params.set("limit", "60");
  const queryString = params.toString();
  const loading = loadedQuery !== queryString;

  useEffect(() => {
    fetch("/api/categories")
      .then((res) => res.json())
      .then((data) => {
        if (data?.success) {
          setCategories(data.categories ?? []);
          setBrands(data.brands ?? []);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;

    fetch(`/api/products?${queryString}`)
      .then((res) => res.json())
      .then((data) => {
        if (active && data?.success) {
          setProducts(data.products ?? []);
          setTotalProducts(data.pagination?.total ?? data.products?.length ?? 0);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadedQuery(queryString);
      });

    return () => {
      active = false;
    };
  }, [queryString]);

  // Resolve active title
  let activeTitle = pageTitle;
  if (selectedCategory !== "all") {
    for (const parent of categories) {
      if (parent.slug === selectedCategory) {
        activeTitle = parent.name;
        break;
      }
      const child = parent.children.find((c) => c.slug === selectedCategory);
      if (child) {
        activeTitle = child.name;
        break;
      }
    }
  } else if (selectedBrand !== "all") {
    const matchedBrand = brands.find((b) => b.slug === selectedBrand);
    if (matchedBrand) activeTitle = `Thương hiệu ${matchedBrand.name}`;
  }

  return (
    <>
      <div className="bg-[#f7f8fa] py-3 border-b border-gray-100">
        <div className="max-w-[1200px] mx-auto px-4 flex items-center gap-2 text-xs sm:text-sm text-gray-500">
          <Link href="/" className="hover:text-[#1b7dae] transition-colors">
            Trang chủ
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link href="/collections/all" className="hover:text-[#1b7dae] transition-colors">
            Sản phẩm
          </Link>
          {activeTitle !== "Tất cả sản phẩm" && (
            <>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="text-[#1b7dae] font-semibold">{activeTitle}</span>
            </>
          )}
        </div>
      </div>

      <main className="max-w-[1200px] mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Sidebar Filters */}
          <aside className="lg:col-span-3 space-y-6 bg-[#fbfcfd] p-5 rounded-2xl border border-gray-100">
            <div>
              <h3 className="font-bold text-base text-[#212b36] mb-3 pb-2 border-b border-gray-200 flex items-center gap-2">
                <Filter className="w-4 h-4 text-[#1b7dae]" />
                Danh mục sản phẩm
              </h3>
              <ul className="space-y-1 text-xs sm:text-sm max-h-[340px] overflow-y-auto pr-1">
                <li>
                  <button
                    type="button"
                    onClick={() => setSelectedCategory("all")}
                    className={`w-full text-left py-1.5 px-2.5 rounded-lg transition-colors cursor-pointer ${
                      selectedCategory === "all"
                        ? "bg-[#1b7dae] text-white font-semibold"
                        : "text-gray-700 hover:text-[#1b7dae] hover:bg-gray-100"
                    }`}
                  >
                    Tất cả danh mục
                  </button>
                </li>
                {categories.map((cat) => (
                  <li key={cat.id} className="space-y-1">
                    <button
                      type="button"
                      onClick={() => setSelectedCategory(cat.slug)}
                      className={`w-full text-left py-1.5 px-2.5 rounded-lg transition-colors cursor-pointer flex items-center justify-between ${
                        selectedCategory === cat.slug
                          ? "bg-[#1b7dae] text-white font-semibold"
                          : "text-gray-800 font-medium hover:text-[#1b7dae] hover:bg-gray-100"
                      }`}
                    >
                      <span className="truncate">{cat.name}</span>
                      <span className="text-[10px] opacity-75 ml-1">
                        ({cat.productCount})
                      </span>
                    </button>
                    {cat.children.length > 0 && (
                      <ul className="pl-3 space-y-0.5 border-l border-gray-200 ml-2">
                        {cat.children
                          .filter((sub) => sub.productCount > 0 || selectedCategory === cat.slug || selectedCategory === sub.slug)
                          .map((sub) => (
                            <li key={sub.id}>
                              <button
                                type="button"
                                onClick={() => setSelectedCategory(sub.slug)}
                                className={`w-full text-left py-1 px-2 rounded-md text-xs transition-colors cursor-pointer flex items-center justify-between ${
                                  selectedCategory === sub.slug
                                    ? "bg-blue-50 text-[#1b7dae] font-semibold"
                                    : "text-gray-600 hover:text-[#1b7dae]"
                                }`}
                              >
                                <span className="truncate">{sub.name}</span>
                                <span className="text-[10px] text-gray-400">
                                  {sub.productCount}
                                </span>
                              </button>
                            </li>
                          ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {/* Brands Filter */}
            {brands.length > 0 && (
              <div>
                <h3 className="font-bold text-sm text-[#212b36] mb-2.5 pb-2 border-b border-gray-200 flex items-center gap-2">
                  <Tag className="w-4 h-4 text-[#1b7dae]" />
                  Thương hiệu
                </h3>
                <select
                  value={selectedBrand}
                  onChange={(e) => setSelectedBrand(e.target.value)}
                  className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm text-gray-700 focus:outline-hidden focus:border-[#1b7dae]"
                >
                  <option value="all">Tất cả thương hiệu</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.slug}>
                      {b.name} ({b.productCount})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Price Filter */}
            <div>
              <h3 className="font-bold text-sm text-[#212b36] mb-3 pb-2 border-b border-gray-200 flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#1b7dae]" />
                Khoảng giá
              </h3>
              <div className="space-y-2 text-xs sm:text-sm text-gray-700">
                {[
                  { value: "all", label: "Tất cả mức giá" },
                  { value: "under-50k", label: "Dưới 50.000₫" },
                  { value: "50k-100k", label: "50.000₫ - 100.000₫" },
                  { value: "100k-200k", label: "100.000₫ - 200.000₫" },
                  { value: "over-200k", label: "Trên 200.000₫" },
                ].map((opt) => (
                  <label key={opt.value} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="price"
                      checked={priceRange === opt.value}
                      onChange={() => setPriceRange(opt.value)}
                      className="accent-[#1b7dae]"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Flash Sale Filter */}
            <div className="pt-2 border-t border-gray-200">
              <label className="flex items-center gap-2 cursor-pointer text-xs sm:text-sm font-medium text-[#ff424e]">
                <input
                  type="checkbox"
                  checked={flashSaleOnly}
                  onChange={(e) => setFlashSaleOnly(e.target.checked)}
                  className="accent-[#ff424e]"
                />
                <span>Chỉ hiện sản phẩm Flash Sale</span>
              </label>
            </div>
          </aside>

          {/* Right Product Grid Area */}
          <div className="lg:col-span-9 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-200">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-[#212b36]">
                  {activeTitle}
                </h1>
                <p className="text-xs text-gray-500 mt-0.5">
                  Hiển thị {products.length} / {totalProducts} sản phẩm
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs sm:text-sm">
                <span className="text-gray-500 flex items-center gap-1">
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  Sắp xếp:
                </span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-gray-700 text-xs sm:text-sm focus:outline-hidden focus:border-[#1b7dae]"
                >
                  <option value="default">Mặc định</option>
                  <option value="best-seller">Bán chạy nhất</option>
                  <option value="price-asc">Giá: Thấp đến cao</option>
                  <option value="price-desc">Giá: Cao đến thấp</option>
                  <option value="name-asc">Tên: A-Z</option>
                  <option value="name-desc">Tên: Z-A</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                  <div
                    key={i}
                    className="bg-gray-50 rounded-xl h-72 animate-pulse border border-gray-100"
                  />
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="text-center py-16 bg-gray-50 rounded-2xl">
                <p className="text-gray-500 text-sm">
                  Không tìm thấy sản phẩm nào phù hợp với bộ lọc.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory("all");
                    setSelectedBrand("all");
                    setPriceRange("all");
                    setFlashSaleOnly(false);
                  }}
                  className="mt-3 text-xs font-semibold text-[#1b7dae] hover:underline cursor-pointer"
                >
                  Xóa bộ lọc
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {products.map((prod) => (
                  <ProductCard
                    key={prod.id}
                    product={prod}
                    showProgressBar={prod.isFlashSale}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
