"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronRight, Calendar, User, ArrowRight } from "lucide-react";
import { CartProvider } from "@/context/CartContext";
import { TopHeader } from "@/components/bachhoanhungoc/TopHeader";
import { Header } from "@/components/bachhoanhungoc/Header";
import { Navbar } from "@/components/bachhoanhungoc/Navbar";
import { Footer } from "@/components/bachhoanhungoc/Footer";
import { FloatingWidgets } from "@/components/bachhoanhungoc/FloatingWidgets";
import { MobileNav } from "@/components/bachhoanhungoc/MobileNav";
import { useStore } from "@/context/StoreContext";
import type { Article } from "@/lib/store/contracts";

interface NewsItem {
  id: string;
  title: string;
  date: string;
  author: string;
  image: string;
  excerpt: string;
  body?: string;
}

const NEWS_ARTICLES: NewsItem[] = [
  {
    id: "news-1",
    title: "5 món quà tặng 20/10 ý nghĩa 100% phụ nữ đều muốn nhận",
    date: "14/10/2022",
    author: "Sapo",
    image:
      "https://bizweb.dktcdn.net/100/468/279/articles/black-woman-holding-christmas-gift-createherstock.jpg?v=1665736925783",
    excerpt:
      "Ngày Phụ nữ Việt Nam 20/10 đang đến rất gần, hãy cùng Bách Hóa Như Ngọc khám phá top 5 món quà tặng thiết thực và tinh tế nhất khiến phái đẹp mỉm cười hạnh phúc...",
  },
  {
    id: "news-2",
    title: "Nên tặng quà giáng sinh gì cho bạn gái mới quen?",
    date: "14/10/2022",
    author: "Sapo",
    image:
      "https://bizweb.dktcdn.net/100/468/279/articles/gifts-1477296936959.jpeg?v=1665736926213",
    excerpt:
      "Giáng sinh là dịp tuyệt vời để thể hiện sự quan tâm đối với nửa kia. Đối với một người bạn gái mới quen, việc chọn quà cần sự khéo léo để vừa tinh tế vừa ngọt ngào...",
  },
  {
    id: "news-3",
    title: "Ý nghĩa hoa hồng trong ngày kỷ niệm, ngày lễ tình nhân",
    date: "14/10/2022",
    author: "Sapo",
    image:
      "https://bizweb.dktcdn.net/100/468/279/articles/anh-hoa-hong-trang-dep-tinh-khiet-3.jpg?v=1665736924493",
    excerpt:
      "Mỗi màu sắc của hoa hồng lại gửi gắm một thông điệp tình cảm sâu sắc. Cùng tìm hiểu ý nghĩa của hoa hồng đỏ, hồng trắng và hồng vàng trong các ngày kỷ niệm đặc biệt...",
  },
  {
    id: "news-4",
    title: "Tặng gì cho một nửa ngày 20-10? Và đây là bí quyết",
    date: "14/10/2022",
    author: "Sapo",
    image:
      "https://bizweb.dktcdn.net/100/468/279/articles/wedding-door-gifts-01.jpg?v=1665736925047",
    excerpt:
      "Không cần những món quà quá đắt tiền, bí quyết để chinh phục trái tim người phụ nữ nằm ở sự chân thành và những món quà gắn liền với thói quen sinh hoạt mỗi ngày...",
  },
  {
    id: "news-5",
    title: "3 món quà Giáng sinh ý nghĩa nhất dành tặng trong mùa Noel",
    date: "14/10/2022",
    author: "Sapo",
    image:
      "https://bizweb.dktcdn.net/100/468/279/articles/introduction.jpg?v=1665736924123",
    excerpt:
      "Mùa đông năm nay, hãy mang hơi ấm đến cho gia đình và bạn bè bằng những món quà Noel ngập tràn yêu thương và ý nghĩa được chuẩn bị công phu từ Bách Hóa Như Ngọc...",
  },
];

export default function TinTucPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [articleId, setArticleId] = useState("");
  const { content } = useStore();
  const articles: NewsItem[] = content?.articles ?? NEWS_ARTICLES;
  const selected = content?.articles.find((article) => article.id === articleId);

  const openArticle = (id: string) => {
    setArticleId(id);
    window.scrollTo({ top: 0 });
  };

  return (
    <CartProvider>
      <div className="min-h-screen bg-white text-[#141414] font-sans antialiased pb-14 lg:pb-0">
        <TopHeader />
        <Header onToggleMobileMenu={() => setMobileMenuOpen(true)} />
        <Navbar />

        {/* Breadcrumb */}
        <div className="bg-[#f7f8fa] py-3 border-b border-gray-100">
          <div className="max-w-[1200px] mx-auto px-4 flex items-center gap-2 text-xs sm:text-sm text-gray-500">
            <Link href="/" className="hover:text-[#1b7dae] transition-colors">
              Trang chủ
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-[#1b7dae] font-semibold">Tin tức</span>
          </div>
        </div>

        <main className="max-w-[1200px] mx-auto px-4 py-8">
          {selected ? (
            <ArticleDetail article={selected} onBack={() => setArticleId("")} />
          ) : (
            <>
              <div className="mb-8">
                <h1 className="text-2xl font-extrabold text-[#212b36] sm:text-3xl">Tin tức &amp; Cẩm nang</h1>
                <p className="mt-1 text-xs text-gray-500 sm:text-sm">Cập nhật thông tin khuyến mãi, mẹo vặt gia đình và cẩm nang tiêu dùng thông minh</p>
              </div>
              {articles.length === 0 && <p className="text-sm text-gray-600">Chưa có bài viết.</p>}
              <div className="mb-8 grid gap-6 md:grid-cols-2">
                {articles.slice(0, 2).map((item) => <ArticleCard key={item.id} item={item} featured onOpen={openArticle} />)}
              </div>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {articles.slice(2).map((item) => <ArticleCard key={item.id} item={item} onOpen={openArticle} />)}
              </div>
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
    </CartProvider>
  );
}

function ArticleCard({ item, featured, onOpen }: { item: NewsItem; featured?: boolean; onOpen: (id: string) => void }) {
  return <article className="group flex flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-xs transition-all hover:shadow-md">
    <div className="relative aspect-video overflow-hidden bg-gray-100">
      <img src={item.image} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
    </div>
    <div className={featured ? "space-y-3 p-5" : "space-y-2 p-4"}>
      <div className="flex flex-wrap gap-3 text-xs text-gray-600">
        <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{item.date}</span>
        <span className="flex items-center gap-1"><User className="h-3.5 w-3.5" />{item.author}</span>
      </div>
      <h2 className={featured ? "text-base font-bold sm:text-lg" : "text-sm font-bold"}>{item.title}</h2>
      <p className="line-clamp-2 text-xs text-gray-600 sm:text-sm">{item.excerpt}</p>
      {item.body && <button type="button" onClick={() => onOpen(item.id)}
        className="flex items-center gap-1 text-xs font-bold text-[#1b7dae] hover:underline">
        Đọc tiếp <ArrowRight className="h-3.5 w-3.5" />
      </button>}
    </div>
  </article>;
}

function ArticleDetail({ article, onBack }: { article: Article; onBack: () => void }) {
  return <article className="mx-auto max-w-[850px] space-y-5">
    <button type="button" onClick={onBack} className="text-sm font-semibold text-[#1b7dae] hover:underline">Quay lại tin tức</button>
    <h1 className="text-2xl font-extrabold sm:text-3xl">{article.title}</h1>
    <p className="text-sm text-gray-600">{article.date} · {article.author}</p>
    <img src={article.image} alt="" className="w-full rounded-xl" />
    <p className="whitespace-pre-wrap break-words leading-relaxed text-gray-700">{article.body}</p>
  </article>;
}
