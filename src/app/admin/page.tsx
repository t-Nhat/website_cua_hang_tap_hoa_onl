import Link from "next/link";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/store/session";
import { AdminDashboard } from "./dashboard";

export default async function AdminPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/account/login");
  if (viewer.role !== "Admin") {
    return <main className="mx-auto w-full max-w-3xl space-y-3 px-4 py-8">
      <h1 className="text-xl font-bold">Bạn không có quyền truy cập khu vực quản trị</h1>
      <Link className="text-[#1b7dae] hover:underline" href="/account">Về tài khoản</Link>
    </main>;
  }
  return <AdminDashboard />;
}
