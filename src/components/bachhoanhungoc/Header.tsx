"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Phone,
  User,
  ShoppingBag,
  Menu,
  Flame,
  ArrowRight,
  Tag,
  PackageCheck,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatVnd } from "@/lib/vietnamese";

interface AutocompleteSuggestion {
  id: string;
  sku: string;
  name: string;
  slug: string;
  price: number;
  originalPrice: number | null;
  discountPercent: number;
  image: string;
  category: string;
  isFlashSale: boolean;
  inStock: boolean;
}

interface AutocompleteResponse {
  query: string;
  totalMatches?: number;
  suggestions: AutocompleteSuggestion[];
  categories: Array<{ id: string; name: string; slug: string }>;
  brands: Array<{ id: string; name: string; slug: string; logo: string | null }>;
  popularKeywords: string[];
}

const DEFAULT_POPULAR = [
  "Mì Hảo Hảo",
  "Sữa tươi",
  "Milo",
  "Nước khoáng Lavie",
  "Bánh Oreo",
  "Gạo ST25",
];

export function Header({ onToggleMobileMenu }: { onToggleMobileMenu?: () => void }) {
  const router = useRouter();
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [autocompleteData, setAutocompleteData] = useState<AutocompleteResponse | null>(
    null
  );
  const { totalItems, setIsCartOpen } = useCart();

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!searchFocused && !trimmed) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        setLoadingSuggestions(true);
        const res = await fetch(
          `/api/search/autocomplete?q=${encodeURIComponent(trimmed)}&limit=6`
        );
        if (!res.ok) return;
        const data = (await res.json()) as AutocompleteResponse;
        if (!cancelled) {
          setAutocompleteData(data);
        }
      } catch {
        // ignore network errors during typing
      } finally {
        if (!cancelled) setLoadingSuggestions(false);
      }
    }, trimmed ? 200 : 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, searchFocused]);

  const handleSubmitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchFocused(false);
    if (q) {
      router.push(`/search?query=${encodeURIComponent(q)}`);
    } else {
      router.push("/search");
    }
  };

  const popularKeywords = autocompleteData?.popularKeywords ?? DEFAULT_POPULAR;

  return (
    <header className="bg-white sticky top-0 z-40 shadow-xs border-b border-gray-100">
      <div className="max-w-[1200px] mx-auto px-4 py-3 sm:py-4">
        <div className="flex items-center justify-between gap-4">
          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={onToggleMobileMenu}
            className="lg:hidden p-2 text-gray-700 hover:text-[#1b7dae] focus:outline-hidden"
            aria-label="Menu"
          >
            <Menu className="w-6 h-6" />
          </button>

          {/* Logo */}
          <div className="shrink-0">
            <Link href="/" title="Bách Hóa Tổng Hợp Như Ngọc" className="block">
              <img
                src="https://bizweb.dktcdn.net/100/468/279/themes/881366/assets/logo.png?1724383668661"
                alt="Bách Hóa Tổng Hợp Như Ngọc"
                className="h-8 sm:h-9 md:h-10 w-auto object-contain"
              />
            </Link>
          </div>

          {/* Search Bar Desktop with Autocomplete */}
          <div className="hidden md:flex flex-1 max-w-[540px] relative">
            <form
              onSubmit={handleSubmitSearch}
              className="w-full flex items-center border-2 border-[#1b7dae] rounded-full overflow-hidden bg-white focus-within:ring-2 focus-within:ring-[#1b7dae]/20 transition-all"
            >
              <input
                type="text"
                placeholder="Tìm mì gói, sữa, gạo, mã SKU..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 220)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setSearchFocused(false);
                }}
                className="w-full px-5 py-2 text-sm text-gray-800 placeholder-gray-400 focus:outline-hidden"
              />
              <button
                type="submit"
                aria-label="Tìm kiếm"
                className="bg-[#1b7dae] text-white px-5 py-2.5 hover:bg-[#145d82] transition-colors flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>

            {/* Autocomplete Dropdown */}
            {searchFocused && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-gray-100 p-4 z-50 max-h-[480px] overflow-y-auto">
                {/* Popular Keywords when empty or quick chips */}
                <div className="mb-3">
                  <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                    Tìm kiếm phổ biến
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {popularKeywords.map((item) => (
                      <button
                        type="button"
                        key={item}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setSearchQuery(item);
                          setSearchFocused(false);
                          router.push(`/search?query=${encodeURIComponent(item)}`);
                        }}
                        className="text-xs bg-gray-50 hover:bg-[#1b7dae] hover:text-white text-gray-700 px-3 py-1 rounded-full border border-gray-200 transition-colors cursor-pointer"
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Matching Categories */}
                {autocompleteData && autocompleteData.categories.length > 0 && (
                  <div className="mb-3 pt-2 border-t border-gray-100">
                    <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                      <Tag className="w-3 h-3 text-[#1b7dae]" />
                      Danh mục phù hợp
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {autocompleteData.categories.map((cat) => (
                        <Link
                          key={cat.id}
                          href={`/${cat.slug}`}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setSearchFocused(false);
                            router.push(`/${cat.slug}`);
                          }}
                          className="text-xs bg-blue-50 text-[#1b7dae] hover:bg-[#1b7dae] hover:text-white px-2.5 py-1 rounded-lg font-medium transition-colors"
                        >
                          {cat.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {/* Product Suggestions */}
                <div className="pt-2 border-t border-gray-100">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                      {searchQuery.trim()
                        ? "Gợi ý sản phẩm"
                        : "Sản phẩm nổi bật"}
                    </span>
                    {loadingSuggestions && (
                      <span className="text-[11px] text-[#1b7dae]">Đang tìm...</span>
                    )}
                  </div>

                  {autocompleteData && autocompleteData.suggestions.length === 0 ? (
                    <div className="py-4 text-center text-xs text-gray-500">
                      Không tìm thấy sản phẩm nào khớp với &quot;{searchQuery}&quot;
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {(autocompleteData?.suggestions ?? []).map((item) => (
                        <Link
                          key={item.id}
                          href={`/products/${item.slug}`}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setSearchFocused(false);
                            router.push(`/products/${item.slug}`);
                          }}
                          className="flex items-center gap-3 py-2 px-2 rounded-xl hover:bg-blue-50/50 transition-colors group"
                        >
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-11 h-11 rounded-lg object-contain bg-gray-50 border border-gray-100 shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-xs sm:text-sm font-medium text-gray-800 group-hover:text-[#1b7dae] line-clamp-1">
                              {item.name}
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-gray-500 mt-0.5">
                              <span>{item.category}</span>
                              {item.isFlashSale && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold bg-rose-50 text-[#ff424e] px-1.5 py-0.2 rounded-full">
                                  <Flame className="w-2.5 h-2.5" /> Flash Sale
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-xs sm:text-sm font-bold text-[#df4c00]">
                              {formatVnd(item.price)}
                            </div>
                            {item.originalPrice && item.originalPrice > item.price && (
                              <div className="text-[10px] text-gray-400 line-through">
                                {formatVnd(item.originalPrice)}
                              </div>
                            )}
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}

                  {searchQuery.trim() && (
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setSearchFocused(false);
                        router.push(
                          `/search?query=${encodeURIComponent(searchQuery.trim())}`
                        );
                      }}
                      className="mt-2 w-full py-2 text-xs font-semibold text-[#1b7dae] bg-blue-50/70 hover:bg-blue-100/70 rounded-xl flex items-center justify-center gap-1 transition-colors cursor-pointer"
                    >
                      <span>
                        Xem tất cả{" "}
                        {autocompleteData?.totalMatches !== undefined
                          ? `${autocompleteData.totalMatches} `
                          : ""}
                        kết quả cho &quot;{searchQuery.trim()}&quot;
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-3 sm:gap-5">
            {/* Hotline */}
            <a
              href="tel:02733867999"
              className="hidden lg:flex items-center gap-2 text-gray-800 hover:text-[#1b7dae] transition-colors group"
            >
              <div className="w-9 h-9 rounded-full bg-blue-50 flex items-center justify-center text-[#1b7dae] group-hover:bg-[#1b7dae] group-hover:text-white transition-colors">
                <Phone className="w-4 h-4" />
              </div>
              <div className="text-left text-xs leading-tight">
                <div className="text-gray-400 uppercase text-[10px] font-semibold">
                  Hotline
                </div>
                <div className="font-bold text-sm text-gray-800 group-hover:text-[#1b7dae]">
                  02733867999
                </div>
              </div>
            </a>

            {/* Admin Kho Link */}
            <Link
              href="/admin"
              className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white text-xs font-semibold transition-colors border border-emerald-200"
              title="Quản lý Kho NSX–HSD, Flash Sale & Health-check"
            >
              <PackageCheck className="w-3.5 h-3.5" />
              <span>Quản trị Kho</span>
            </Link>

            {/* Account */}
            <div
              className="hidden sm:block relative"
              onMouseEnter={() => setAccountMenuOpen(true)}
              onMouseLeave={() => setAccountMenuOpen(false)}
            >
              <button
                type="button"
                className="flex items-center gap-2 text-gray-800 hover:text-[#1b7dae] transition-colors group py-1"
              >
                <div className="w-9 h-9 rounded-full bg-gray-50 flex items-center justify-center text-gray-700 group-hover:text-[#1b7dae] group-hover:bg-blue-50 transition-colors">
                  <User className="w-4 h-4" />
                </div>
                <div className="text-left hidden lg:block text-xs leading-tight">
                  <span className="font-medium text-gray-800 group-hover:text-[#1b7dae]">
                    Tài khoản
                  </span>
                </div>
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 top-full pt-1 w-48 z-50">
                  <div className="bg-white rounded-xl shadow-xl border border-gray-100 py-2">
                    <Link
                      href="/account/login"
                      className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-[#1b7dae] transition-colors"
                    >
                      Đăng nhập
                    </Link>
                    <Link
                      href="/account/register"
                      className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-[#1b7dae] transition-colors"
                    >
                      Đăng ký
                    </Link>
                    <Link
                      href="/admin"
                      className="block px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 border-t border-gray-100 mt-1"
                    >
                      Admin Kho / NSX–HSD
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Shopping Cart Button */}
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="flex items-center gap-2 text-gray-800 hover:text-[#1b7dae] transition-colors group relative cursor-pointer"
              title="Xem giỏ hàng"
            >
              <div className="w-9 h-9 rounded-full bg-blue-50 flex items-center justify-center text-[#1b7dae] group-hover:bg-[#1b7dae] group-hover:text-white transition-colors relative">
                <ShoppingBag className="w-4 h-4" />
                <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center shadow-xs">
                  {totalItems}
                </span>
              </div>
              <div className="text-left hidden lg:block text-xs leading-tight">
                <span className="font-semibold text-gray-800 group-hover:text-[#1b7dae]">
                  Giỏ hàng
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="mt-3 md:hidden">
          <form
            onSubmit={handleSubmitSearch}
            className="w-full flex items-center border border-[#1b7dae] rounded-full overflow-hidden bg-white"
          >
            <input
              type="text"
              placeholder="Bạn cần tìm gì?"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-4 py-1.5 text-xs text-gray-800 placeholder-gray-400 focus:outline-hidden"
            />
            <button
              type="submit"
              aria-label="Tìm kiếm"
              className="bg-[#1b7dae] text-white px-4 py-2 hover:bg-[#145d82] flex items-center justify-center shrink-0"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
