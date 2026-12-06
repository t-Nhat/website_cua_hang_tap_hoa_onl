"use client";

import { useState, type FormEvent, type InputHTMLAttributes } from "react";
import { useStoreResource } from "@/hooks/useStoreResource";
import { useStore } from "@/context/StoreContext";
import { errorMessage, storeRequest } from "@/lib/store/client";
import type { Address, AddressInput, PointsHistory, Profile, Viewer } from "@/lib/store/contracts";

export const panel = "space-y-4 rounded-2xl border border-gray-100 bg-white p-5 shadow-xs sm:p-6";
export const primaryButton = "rounded-lg bg-[#1b7dae] px-4 py-2 text-sm font-semibold text-white hover:bg-[#145d82] disabled:opacity-50";
export const inputClass = "mt-1 w-full rounded-lg border border-gray-200 p-2.5 text-sm focus:border-[#1b7dae] focus:outline-hidden disabled:bg-gray-50";

export function Field({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return <label className="block text-sm text-gray-700">{label}<input {...props} className={inputClass} /></label>;
}

export function Feedback({ error, notice }: { error?: string; notice?: string }) {
  return error ? <p role="alert" className="text-sm text-red-700">{error}</p>
    : notice ? <p role="status" className="text-sm text-green-700">{notice}</p> : null;
}

export function ProfilePanel({ viewer }: { viewer: Viewer }) {
  const { refreshSession } = useStore();
  const { data, error, loading, reload } = useStoreResource<Profile>("/api/account/profile");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ error?: string; notice?: string }>({});

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setFeedback({});
    try {
      await storeRequest("/api/account/profile", "PUT", {
        name: form.get("name"), phone: form.get("phone"), birthDate: form.get("birthDate"),
      });
      await Promise.all([reload(), refreshSession()]);
      setFeedback({ notice: "Đã cập nhật hồ sơ." });
    } catch (error) {
      setFeedback({ error: errorMessage(error) });
    } finally {
      setSaving(false);
    }
  }

  return <section className={panel}>
    <h2 className="text-base font-bold">Hồ sơ cá nhân</h2>
    {loading && <p role="status" className="text-sm">Đang tải hồ sơ…</p>}
    <Feedback error={error} />
    {data && <form onSubmit={save} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Họ và tên" name="name" defaultValue={data.name} required maxLength={100} />
        <Field label="Số điện thoại" name="phone" type="tel" defaultValue={data.phone} maxLength={20} />
        <Field label="Email" type="email" value={viewer.email} disabled />
        <Field label="Ngày sinh" name="birthDate" type="date" defaultValue={data.birthDate} />
      </div>
      <Feedback {...feedback} />
      <button className={primaryButton} disabled={saving}>{saving ? "Đang lưu…" : "Lưu thay đổi"}</button>
    </form>}
    <form action="/api/auth/google/link" method="post">
      <button className="text-sm font-semibold text-[#1b7dae]">Liên kết tài khoản Google</button>
    </form>
  </section>;
}

export function AddressPanel() {
  const { data, error, loading, reload } = useStoreResource<Address[]>("/api/account/addresses");
  const [draft, setDraft] = useState<Address | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ error?: string; notice?: string }>({});

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const id = draft && draft !== "new" ? draft.id : undefined;
    const input: AddressInput = {
      recipient: String(form.get("recipient") ?? ""), phone: String(form.get("phone") ?? ""),
      address: String(form.get("address") ?? ""), isDefault: form.has("isDefault"),
    };
    await change(
      () => storeRequest(`/api/account/addresses${id ? `/${encodeURIComponent(id)}` : ""}`, "PUT", input),
      "Đã lưu địa chỉ.",
    );
  }

  async function change(write: () => Promise<unknown>, notice: string) {
    setBusy(true);
    setFeedback({});
    try {
      await write();
      setDraft(null);
      await reload();
      setFeedback({ notice });
    } catch (error) {
      setFeedback({ error: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  const editing = draft === "new" ? null : draft;
  return <section className={panel}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-base font-bold">Sổ địa chỉ nhận hàng</h2>
      {data && !draft && <button className={primaryButton} onClick={() => setDraft("new")}>Thêm địa chỉ</button>}
    </div>
    {loading && <p role="status" className="text-sm">Đang tải địa chỉ…</p>}
    <Feedback error={error || feedback.error} notice={feedback.notice} />
    {data?.length === 0 && !draft && <p className="text-sm text-gray-600">Bạn chưa có địa chỉ nhận hàng.</p>}
    {data?.map((item) => <article key={item.id} className="space-y-1 rounded-xl border border-blue-100 p-4 text-sm">
      <p className="font-semibold">{item.recipient} <span className="font-normal text-gray-600">{item.phone}</span></p>
      <p>{item.address}</p>
      {item.isDefault && <span className="text-xs font-semibold text-[#1b7dae]">Địa chỉ mặc định</span>}
      <div className="flex gap-4 pt-1">
        <button className="text-[#1b7dae]" disabled={busy} onClick={() => setDraft(item)}>Sửa</button>
        <button className="text-red-700" disabled={busy} onClick={() => {
          if (window.confirm("Xóa địa chỉ nhận hàng này?")) {
            void change(() => storeRequest(`/api/account/addresses/${encodeURIComponent(item.id)}`, "DELETE"), "Đã xóa địa chỉ.");
          }
        }}>Xóa</button>
      </div>
    </article>)}
    {data && draft && <form key={editing?.id ?? "new"} onSubmit={save} className="space-y-3 rounded-xl border border-gray-200 p-4">
      <Field label="Người nhận" name="recipient" required maxLength={100} defaultValue={editing?.recipient} />
      <Field label="Số điện thoại" name="phone" type="tel" required maxLength={20} defaultValue={editing?.phone} />
      <Field label="Địa chỉ giao hàng" name="address" required maxLength={350} defaultValue={editing?.address} />
      <label className="flex gap-2 text-sm"><input type="checkbox" name="isDefault" defaultChecked={editing?.isDefault ?? data.length === 0} /> Đặt làm địa chỉ mặc định</label>
      <div className="flex gap-3">
        <button className={primaryButton} disabled={busy}>{busy ? "Đang lưu…" : "Lưu địa chỉ"}</button>
        <button type="button" disabled={busy} onClick={() => setDraft(null)} className="text-sm text-gray-700">Hủy</button>
      </div>
    </form>}
  </section>;
}

export function PointsPanel() {
  const { data, error, loading } = useStoreResource<PointsHistory>("/api/account/points");
  return <section className={panel}>
    <h2 className="text-base font-bold">Lịch sử điểm tích lũy</h2>
    {loading && <p role="status" className="text-sm">Đang tải lịch sử điểm…</p>}
    <Feedback error={error} />
    {data && <>
      <p className="text-sm font-semibold">Điểm hiện có: {data.balance.toLocaleString("vi-VN")}</p>
      {data.entries.length === 0 ? <p className="text-sm text-gray-600">Bạn chưa có giao dịch điểm.</p> :
        <ul className="divide-y divide-gray-100 text-sm">
          {data.entries.map((entry) => <li key={entry.id} className="flex items-center justify-between gap-3 py-3">
            <div><p>{entry.description}</p><time dateTime={entry.date} className="text-xs text-gray-600">{new Date(entry.date).toLocaleDateString("vi-VN")}</time></div>
            <span className="font-semibold">{entry.change > 0 ? "+" : ""}{entry.change.toLocaleString("vi-VN")}</span>
          </li>)}
        </ul>}
    </>}
  </section>;
}
