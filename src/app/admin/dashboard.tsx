"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Feedback, Field, inputClass, panel, primaryButton } from "@/components/bachhoanhungoc/AccountPanels";
import { useStoreResource } from "@/hooks/useStoreResource";
import { useStore } from "@/context/StoreContext";
import { errorMessage, storeRequest } from "@/lib/store/client";
import {
  infoPages, type Article, type Banner, type ContactInfo, type ContactMessage, type InfoPage,
  type InfoPageKey, type ManagedUser,
} from "@/lib/store/contracts";

const tabs = {
  users: "Tài khoản", banners: "Banner", articles: "Tin tức", pages: "Giới thiệu và chính sách",
  contact: "Thông tin liên hệ", messages: "Tin nhắn",
} as const;
type Tab = keyof typeof tabs;

export function AdminDashboard() {
  const [tab, setTab] = useState<Tab>("users");
  return <main className="min-h-screen bg-[#f8f9fa]">
    <div className="mx-auto max-w-[1200px] space-y-5 px-4 py-6 sm:py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-[#212b36] sm:text-2xl">Quản trị cửa hàng</h1>
        <Link href="/account" className="text-sm font-semibold text-[#1b7dae] hover:underline">Về tài khoản</Link>
      </header>
      <nav aria-label="Quản trị" className="flex flex-wrap gap-2">
        {(Object.keys(tabs) as Tab[]).map((key) => <button type="button" key={key} aria-pressed={tab === key} onClick={() => setTab(key)}
          className={`rounded-lg border px-3 py-2 text-sm font-medium ${tab === key ? "border-[#1b7dae] bg-blue-50 text-[#145d82]" : "border-gray-200 bg-white text-gray-700"}`}>
          {tabs[key]}
        </button>)}
      </nav>
      {tab === "users" && <Users />}
      {(tab === "banners" || tab === "articles") && <ContentList key={tab} resource={tab} />}
      {tab === "pages" && <Pages />}
      {tab === "contact" && <Contact />}
      {tab === "messages" && <Messages />}
    </div>
  </main>;
}

function useSave(reload: () => Promise<void>, refreshStorefront = false) {
  const { refreshContent } = useStore();
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ error?: string; notice?: string }>({});
  async function save(write: () => Promise<unknown>, notice = "Đã lưu thay đổi.") {
    setSaving(true);
    setFeedback({});
    try {
      await write();
      await Promise.all([reload(), refreshStorefront ? refreshContent() : undefined]);
      setFeedback({ notice });
      return true;
    } catch (error) {
      setFeedback({ error: errorMessage(error) });
      return false;
    } finally {
      setSaving(false);
    }
  }
  return { saving, feedback, save };
}

function Users() {
  const [query, setQuery] = useState("");
  const path = `/api/admin/users?q=${encodeURIComponent(query)}`;
  const { data, loading, error, reload } = useStoreResource<ManagedUser[]>(path);
  const { saving, feedback, save } = useSave(reload);

  return <section className={panel}>
    <h2 className="font-bold">Tài khoản nhân viên và khách hàng</h2>
    <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
      event.preventDefault();
      setQuery(String(new FormData(event.currentTarget).get("q") ?? "").trim());
    }}>
      <Field label="Tìm theo tên hoặc email" name="q" type="search" maxLength={100} />
      <button className={primaryButton}>Tìm</button>
    </form>
    {loading && <p role="status" className="text-sm">Đang tải tài khoản…</p>}
    <Feedback error={error || feedback.error} notice={feedback.notice} />
    {data?.length === 0 && <p className="text-sm text-gray-600">Không tìm thấy tài khoản.</p>}
    <ul className="divide-y divide-gray-100">
      {data?.map((user) => <li key={user.id} className="py-3">
        <form key={`${user.role}:${user.locked}`} className="grid items-end gap-2 sm:grid-cols-[1fr_auto_auto_auto]" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void save(() => storeRequest(`/api/admin/users/${encodeURIComponent(user.id)}`, "PUT", {
            role: form.get("role"), locked: form.has("locked"),
          }));
        }}>
          <div className="min-w-0"><p className="font-semibold">{user.name}</p><p className="break-all text-sm text-gray-600">{user.email}</p></div>
          <label className="text-sm">Vai trò<select className={inputClass} name="role" defaultValue={user.role}>
            <option value="Member">Khách hàng</option><option value="Staff">Nhân viên</option>
          </select></label>
          <label className="flex items-center gap-2 py-2 text-sm"><input type="checkbox" name="locked" defaultChecked={user.locked} /> Khóa tài khoản</label>
          <button className={primaryButton} disabled={saving}>Lưu</button>
        </form>
      </li>)}
    </ul>
  </section>;
}

function TextArea({ name, label, value, maxLength }: { name: string; label: string; value?: string; maxLength: number }) {
  return <label className="block text-sm text-gray-700">{label}
    <textarea name={name} defaultValue={value} maxLength={maxLength} rows={5} required className={inputClass} />
  </label>;
}

function ContentList({ resource }: { resource: "banners" | "articles" }) {
  const path = `/api/admin/${resource}`;
  const { data, loading, error, reload } = useStoreResource<(Banner | Article)[]>(path);
  const { saving, feedback, save } = useSave(reload, true);
  const [draft, setDraft] = useState<Banner | Article | "new" | null>(null);
  const banner = draft && draft !== "new" && "position" in draft ? draft : null;
  const article = draft && draft !== "new" && "excerpt" in draft ? draft : null;
  const item = banner || article;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const common = { title: form.get("title"), image: form.get("image"), published: form.has("published") };
    const input = resource === "banners" ? { ...common, href: form.get("href"), position: Number(form.get("position")) }
      : { ...common, date: form.get("date"), author: form.get("author"), excerpt: form.get("excerpt"), body: form.get("body") };
    if (await save(() => storeRequest(item ? `${path}/${encodeURIComponent(item.id)}` : path, "PUT", input))) setDraft(null);
  }

  function remove(id: string) {
    if (!window.confirm("Xóa nội dung này?")) return;
    void save(() => storeRequest(`${path}/${encodeURIComponent(id)}`, "DELETE"), "Đã xóa nội dung.");
  }

  return <section className={panel}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-bold">{tabs[resource]}</h2>
      {data && !draft && <button onClick={() => setDraft("new")} className={primaryButton}>
        {resource === "banners" ? "Thêm banner" : "Thêm bài viết"}
      </button>}
    </div>
    {loading && <p role="status" className="text-sm">Đang tải nội dung…</p>}
    <Feedback error={error || feedback.error} notice={feedback.notice} />
    {draft && <form key={item?.id ?? "new"} onSubmit={submit} className="space-y-3 rounded-xl border border-gray-200 p-4">
      <Field label="Tiêu đề" name="title" defaultValue={item?.title} maxLength={150} required />
      <Field label="Đường dẫn ảnh" name="image" defaultValue={item?.image} maxLength={500} required />
      {resource === "banners" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Liên kết nội bộ" name="href" defaultValue={banner?.href} maxLength={500} required />
          <Field label="Thứ tự hiển thị" name="position" type="number" min={0} max={10000} defaultValue={banner?.position ?? 0} required />
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Ngày đăng" name="date" type="date" defaultValue={article?.date} required />
            <Field label="Tác giả" name="author" defaultValue={article?.author} maxLength={100} required />
          </div>
          <TextArea label="Tóm tắt" name="excerpt" maxLength={500} value={article?.excerpt} />
          <TextArea label="Nội dung" name="body" maxLength={25000} value={article?.body} />
        </>
      )}
      <label className="flex gap-2 text-sm"><input type="checkbox" name="published" defaultChecked={item?.published} /> Hiển thị công khai</label>
      <div className="flex gap-3">
        <button className={primaryButton} disabled={saving}>Lưu</button>
        <button type="button" className="text-sm" disabled={saving} onClick={() => setDraft(null)}>Hủy</button>
      </div>
    </form>}
    {data?.length === 0 && !draft && <p className="text-sm text-gray-600">Chưa có nội dung.</p>}
    <ul className="divide-y divide-gray-100">
      {data?.map((entry) => <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
        <div><p className="font-semibold">{entry.title}</p><p className="text-gray-600">{entry.published ? "Đang hiển thị" : "Đang ẩn"}{"position" in entry ? ` · Thứ tự ${entry.position}` : ""}</p></div>
        <div className="flex gap-4">
          <button className="text-[#1b7dae]" disabled={saving} onClick={() => setDraft(entry)}>Sửa</button>
          <button className="text-red-700" disabled={saving} onClick={() => remove(entry.id)}>Xóa</button>
        </div>
      </li>)}
    </ul>
  </section>;
}

function Pages() {
  const [key, setKey] = useState<InfoPageKey>("gioi-thieu");
  const { data, loading, error, reload } = useStoreResource<Partial<Record<InfoPageKey, InfoPage>>>("/api/admin/pages");
  const { saving, feedback, save } = useSave(reload, true);
  return <section className={panel}>
    <h2 className="font-bold">Giới thiệu và chính sách</h2>
    {loading && <p role="status" className="text-sm">Đang tải nội dung…</p>}
    <Feedback error={error || feedback.error} notice={feedback.notice} />
    {data && <>
      <label className="block max-w-xs text-sm">Trang hiển thị
        <select className={inputClass} value={key} disabled={saving} onChange={(event) => setKey(event.target.value as InfoPageKey)}>
          {Object.entries(infoPages).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <form key={key} className="space-y-3" onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        void save(() => storeRequest(`/api/admin/pages/${key}`, "PUT", { title: form.get("title"), body: form.get("body") }));
      }}>
        <Field label="Tiêu đề" name="title" maxLength={150} defaultValue={data[key]?.title ?? infoPages[key]} required />
        <TextArea label="Nội dung" name="body" maxLength={25000} value={data[key]?.body} />
        <button className={primaryButton} disabled={saving}>Lưu trang</button>
      </form>
    </>}
  </section>;
}

function Contact() {
  const path = "/api/admin/contact";
  const { data, loading, error, reload } = useStoreResource<ContactInfo | null>(path);
  const { saving, feedback, save } = useSave(reload, true);
  return <section className={panel}>
    <h2 className="font-bold">Thông tin liên hệ cửa hàng</h2>
    {loading && <p role="status" className="text-sm">Đang tải liên hệ…</p>}
    <Feedback error={error || feedback.error} notice={feedback.notice} />
    {data !== undefined && <form className="space-y-3" onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      void save(() => storeRequest(path, "PUT", Object.fromEntries(form)));
    }}>
      <Field label="Địa chỉ" name="address" defaultValue={data?.address} maxLength={350} required />
      <Field label="Hotline" name="phone" type="tel" defaultValue={data?.phone} maxLength={20} required />
      <Field label="Email" name="email" type="email" defaultValue={data?.email} maxLength={254} required />
      <Field label="Giờ làm việc" name="hours" defaultValue={data?.hours} maxLength={150} required />
      <button className={primaryButton} disabled={saving}>Lưu thông tin</button>
    </form>}
  </section>;
}

function Messages() {
  const { data, loading, error } = useStoreResource<ContactMessage[]>("/api/admin/messages");
  return <section className={panel}>
    <h2 className="font-bold">Tin nhắn liên hệ</h2>
    {loading && <p role="status" className="text-sm">Đang tải tin nhắn…</p>}
    <Feedback error={error} />
    {data?.length === 0 && <p className="text-sm text-gray-600">Chưa có tin nhắn.</p>}
    <ul className="divide-y divide-gray-100">
      {data?.map((message) => <li key={message.id} className="space-y-1 py-3 text-sm">
        <p className="font-semibold">{message.name} <time dateTime={message.createdAt} className="font-normal text-gray-600">{new Date(message.createdAt).toLocaleString("vi-VN")}</time></p>
        <p className="break-all text-gray-600">{message.email}{message.phone && ` · ${message.phone}`}</p>
        <p className="whitespace-pre-wrap break-words">{message.message}</p>
      </li>)}
    </ul>
  </section>;
}
