"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  User,
  Package,
  MapPin,
  LogOut,
  Star,
  ExternalLink,
} from "lucide-react";
import { CartProvider } from "@/context/CartContext";
import { TopHeader } from "@/components/bachhoanhungoc/TopHeader";
import { Header } from "@/components/bachhoanhungoc/Header";
import { Navbar } from "@/components/bachhoanhungoc/Navbar";
import { Footer } from "@/components/bachhoanhungoc/Footer";
import { FloatingWidgets } from "@/components/bachhoanhungoc/FloatingWidgets";
import { MobileNav } from "@/components/bachhoanhungoc/MobileNav";
import { useStore } from "@/context/StoreContext";
import { AddressPanel, Feedback, PointsPanel, ProfilePanel, panel, primaryButton } from "@/components/bachhoanhungoc/AccountPanels";
import { GoogleStatus } from "@/components/bachhoanhungoc/GoogleStatus";
import { errorMessage } from "@/lib/store/client";

export default function AccountPage() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"profile" | "orders" | "addresses" | "points">("profile");
  const { session, logout } = useStore();
  const viewer = session.viewer;
  const [logoutError, setLogoutError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  async function signOut() {
    setLoggingOut(true);
    setLogoutError("");
    try {
      await logout();
      router.replace("/");
    } catch (error) {
      setLogoutError(errorMessage(error));
      setLoggingOut(false);
    }
  }

  const mockOrders = [
    {
      id: "#NHUNGOC-1082",
      date: "12/10/2026",
      items: "2 sản phẩm (Mì Hảo Hảo Tôm Chua Cay, Nước Mắm Nam Ngư)",
      total: "285.000₫",
      status: "Đang giao hàng",
      statusColor: "text-blue-600 bg-blue-50 border-blue-200",
    },
    {
      id: "#NHUNGOC-0941",
      date: "28/09/2026",
      items: "5 sản phẩm (Sữa Tươi TH True Milk, Dầu Ăn Simply, Gạo ST25)",
      total: "640.000₫",
      status: "Đã hoàn thành",
      statusColor: "text-green-600 bg-green-50 border-green-200",
    },
  ];

  return (
    <CartProvider>
      <div className="min-h-screen bg-[#f8f9fa] text-[#141414] font-sans antialiased pb-14 lg:pb-0">
        <TopHeader />
        <Header onToggleMobileMenu={() => setMobileMenuOpen(true)} />
        <Navbar />

        {/* Breadcrumb */}
        <div className="bg-white py-3 border-b border-gray-100 shadow-2xs">
          <div className="max-w-[1200px] mx-auto px-4 flex items-center gap-2 text-xs sm:text-sm text-gray-500">
            <Link href="/" className="hover:text-[#1b7dae] transition-colors">
              Trang chủ
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-[#1b7dae] font-semibold">Tài khoản của tôi</span>
          </div>
        </div>

        <main className="max-w-[1200px] mx-auto px-4 py-8">
          <h1 className="text-xl sm:text-2xl font-bold text-[#212b36] mb-6">
            Trang tài khoản khách hàng
          </h1>

          <GoogleStatus />
          {session.status === "loading" && <p role="status">Đang kiểm tra phiên đăng nhập…</p>}
          <Feedback error={session.message} />
          {session.status === "ready" && !viewer && (
            <section className={panel}>
              <p className="text-sm">Đăng nhập để quản lý tài khoản của bạn.</p>
              <Link href="/account/login" className={primaryButton}>Đăng nhập</Link>
            </section>
          )}
          {viewer && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {/* Sidebar */}
            <div className="md:col-span-1 space-y-4">
              <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs text-center">
                <div className="w-16 h-16 rounded-full bg-blue-50 text-[#1b7dae] flex items-center justify-center mx-auto mb-3 font-bold text-xl border-2 border-[#1b7dae]">
                  {viewer.name.trim().split(/\s+/).slice(-2).map((part) => part[0]).join("").toUpperCase()}
                </div>
                <h3 className="font-bold text-gray-900 text-sm">
                  {viewer.name}
                </h3>
                <p className="break-all text-xs text-gray-500 mt-0.5">{viewer.email}</p>
              </div>

              <div className="bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden">
                <nav className="divide-y divide-gray-100 text-xs sm:text-sm font-medium">
                  <button
                    onClick={() => setActiveTab("profile")}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${
                      activeTab === "profile"
                        ? "bg-blue-50/70 text-[#1b7dae] font-bold"
                        : "text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    <User className="w-4 h-4" />
                    Thông tin tài khoản
                  </button>

                  <button
                    onClick={() => setActiveTab("orders")}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${
                      activeTab === "orders"
                        ? "bg-blue-50/70 text-[#1b7dae] font-bold"
                        : "text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    <Package className="w-4 h-4" />
                    Đơn hàng của bạn ({mockOrders.length})
                  </button>

                  <button
                    onClick={() => setActiveTab("addresses")}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${
                      activeTab === "addresses"
                        ? "bg-blue-50/70 text-[#1b7dae] font-bold"
                        : "text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    <MapPin className="w-4 h-4" />
                    Sổ địa chỉ nhận hàng
                  </button>

                  <button
                    onClick={() => setActiveTab("points")}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-gray-50 ${activeTab === "points" ? "bg-blue-50/70 font-bold text-[#1b7dae]" : "text-gray-700"}`}
                  >
                    <Star className="w-4 h-4" />
                    Lịch sử điểm tích lũy
                  </button>
                  {viewer.role === "Admin" && (
                    <Link href="/admin" className="block px-4 py-3 text-[#1b7dae] hover:bg-gray-50">Quản trị cửa hàng</Link>
                  )}
                  <button type="button" disabled={loggingOut} onClick={signOut}
                    className="w-full flex items-center gap-3 px-4 py-3 text-left text-red-600 hover:bg-red-50">
                    <LogOut className="w-4 h-4" />
                    {loggingOut ? "Đang đăng xuất…" : "Đăng xuất"}
                  </button>
                </nav>
              </div>
              <Feedback error={logoutError} />
            </div>

            {/* Main Content Pane */}
            <div className="md:col-span-3">
              {activeTab === "profile" && <ProfilePanel key={viewer.id} viewer={viewer} />}
              {activeTab === "points" && <PointsPanel key={viewer.id} />}

              {activeTab === "orders" && (
                <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6">
                  <div className="border-b border-gray-100 pb-4 mb-4 flex justify-between items-center">
                    <div>
                      <h2 className="text-base font-bold text-gray-900">
                        Đơn hàng của bạn
                      </h2>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Theo dõi tình trạng đơn đặt hàng tại Bách Hóa Như Ngọc
                      </p>
                    </div>
                    <Link
                      href="/collections/all"
                      className="text-xs font-semibold text-[#1b7dae] hover:underline flex items-center gap-1"
                    >
                      Mua thêm <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-gray-50 text-gray-600 border-b border-gray-100">
                          <th className="p-3">Mã đơn</th>
                          <th className="p-3">Ngày đặt</th>
                          <th className="p-3">Chi tiết hàng</th>
                          <th className="p-3">Tổng tiền</th>
                          <th className="p-3">Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {mockOrders.map((order) => (
                          <tr key={order.id} className="hover:bg-gray-50/50">
                            <td className="p-3 font-bold text-[#1b7dae]">
                              {order.id}
                            </td>
                            <td className="p-3 text-gray-600">{order.date}</td>
                            <td className="p-3 text-gray-800 line-clamp-1 max-w-[200px]">
                              {order.items}
                            </td>
                            <td className="p-3 font-bold text-gray-900">
                              {order.total}
                            </td>
                            <td className="p-3">
                              <span
                                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${order.statusColor}`}
                              >
                                {order.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === "addresses" && <AddressPanel key={viewer.id} />}
            </div>
          </div>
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
