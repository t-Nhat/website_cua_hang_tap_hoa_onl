"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

const messages: Record<string, string> = {
  unavailable: "Đăng nhập Google hiện chưa khả dụng.",
  invalid: "Phiên đăng nhập Google không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.",
  link_required: "Email này đã có tài khoản. Hãy đăng nhập bằng mật khẩu rồi liên kết Google ở hồ sơ cá nhân.",
  conflict: "Tài khoản Google không thể được liên kết hoặc tài khoản cửa hàng đã bị khóa.",
  linked: "Đã liên kết tài khoản Google.",
};

function Status() {
  const params = useSearchParams();
  const status = params.get("google");
  if (params.get("verified") === "1") {
    return <p role="status" className="my-3 text-sm text-green-700">Email đã được xác thực. Bạn có thể đăng nhập.</p>;
  }
  if (!status || !Object.hasOwn(messages, status)) return null;
  return <p role={status === "linked" ? "status" : "alert"} className={`my-3 text-sm ${status === "linked" ? "text-green-700" : "text-red-700"}`}>{messages[status]}</p>;
}

export function GoogleStatus() {
  return <Suspense><Status /></Suspense>;
}
