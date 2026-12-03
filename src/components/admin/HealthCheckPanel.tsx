"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Activity, CheckCircle2, Database, RefreshCw, XCircle } from "lucide-react";

interface HealthPayload {
  status: string;
  service: string;
  timestamp: string;
  uptimeSeconds: number;
  environment: string;
  database: {
    connected: boolean;
    provider: string;
    server?: string;
    databaseName?: string;
    edition?: string;
    authMode?: string;
    latencyMs?: number;
    error?: string;
    counts?: {
      categories: number;
      brands: number;
      products: number;
      inventoryBatches: number;
      activeFlashSales: number;
      users: number;
      orders: number;
    };
  };
  inventoryAlerts?: {
    expiredBatches: number;
    nearExpiryBatches: number;
    lowStockProducts: number;
  };
}

export function HealthCheckPanel() {
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [httpCode, setHttpCode] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const runCheck = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      setHttpCode(res.status);
      const json = (await res.json()) as HealthPayload;
      setHealth(json);
    } catch {
      setHttpCode(500);
      setHealth(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void runCheck();
  }, [runCheck]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
              health?.status === "ok"
                ? "bg-emerald-50 text-emerald-600"
                : "bg-rose-50 text-rose-600"
            }`}
          >
            {health?.status === "ok" ? (
              <CheckCircle2 className="w-7 h-7" />
            ) : (
              <XCircle className="w-7 h-7" />
            )}
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <span>Trạng thái hệ thống (/api/health)</span>
              <span
                className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                  health?.status === "ok"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-rose-100 text-rose-800"
                }`}
              >
                HTTP {httpCode ?? "..."} • {health?.status?.toUpperCase() ?? "CHECKING"}
              </span>
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Kiểm tra kết nối Microsoft SQL Server (GroceryStore), độ trễ truy vấn và cảnh báo kho hàng
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void runCheck()}
          disabled={loading}
          className="px-4 py-2 rounded-xl bg-[#1b7dae] hover:bg-[#145d82] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          <span>Kiểm tra lại</span>
        </button>
      </div>

      {health && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs space-y-2">
            <div className="text-xs font-bold text-gray-500 uppercase flex items-center gap-1.5">
              <Database className="w-4 h-4 text-[#1b7dae]" />
              Kết nối SQL Server
            </div>
            <div className="text-sm space-y-1">
              <div>
                Server: <strong>{health.database.server ?? "localhost"}</strong>
              </div>
              <div>
                Database: <strong>{health.database.databaseName ?? "GroceryStore"}</strong>
              </div>
              <div>
                Trạng thái:{" "}
                <strong
                  className={
                    health.database.connected ? "text-emerald-600" : "text-rose-600"
                  }
                >
                  {health.database.connected ? "Connected" : "Disconnected"}
                </strong>
              </div>
              <div>
                Độ trễ: <strong>{health.database.latencyMs ?? "-"} ms</strong>
              </div>
              <div>
                Xác thực: <strong className="text-xs">{health.database.authMode}</strong>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs space-y-2">
            <div className="text-xs font-bold text-gray-500 uppercase flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-emerald-600" />
              Thống kê bảng dữ liệu
            </div>
            {health.database.counts && (
              <div className="grid grid-cols-2 gap-y-1 text-sm">
                <span>Danh mục:</span>
                <strong className="text-right">{health.database.counts.categories}</strong>
                <span>Thương hiệu:</span>
                <strong className="text-right">{health.database.counts.brands}</strong>
                <span>Sản phẩm:</span>
                <strong className="text-right">{health.database.counts.products}</strong>
                <span>Lô kho NSX–HSD:</span>
                <strong className="text-right">
                  {health.database.counts.inventoryBatches}
                </strong>
                <span>Flash Sale đang chạy:</span>
                <strong className="text-right">
                  {health.database.counts.activeFlashSales}
                </strong>
                <span>Người dùng / Đơn:</span>
                <strong className="text-right">
                  {health.database.counts.users} / {health.database.counts.orders}
                </strong>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs space-y-2">
            <div className="text-xs font-bold text-gray-500 uppercase">
              JSON Health Payload
            </div>
            <pre className="bg-gray-900 text-emerald-300 p-3 rounded-xl text-[11px] overflow-x-auto max-h-48">
              {JSON.stringify(health, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
