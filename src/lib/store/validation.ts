import { z } from "zod";
import { infoPages, type InfoPageKey } from "./contracts";

const required = (max: number) => z.string().trim().min(1, "Vui lòng nhập đủ thông tin.").max(max, "Nội dung vượt quá độ dài cho phép.");
export const email = z.email("Email không hợp lệ.").max(254).transform((value) => value.toLowerCase());
const emailInput = z.string().trim().pipe(email);
const phone = z.string().trim().regex(/^[+0-9][0-9 .()-]{7,19}$/, "Số điện thoại không hợp lệ.");
const passwordBytes = z.string().min(1, "Vui lòng nhập mật khẩu.").max(72).refine((value) => new TextEncoder().encode(value).length <= 72, "Mật khẩu tối đa 72 byte.");
export const loginInput = z.object({ email: emailInput, password: passwordBytes });
export const registerInput = z.object({
  email: emailInput,
  password: passwordBytes.refine((password) => password.length >= 8, "Mật khẩu cần ít nhất 8 ký tự."),
  name: required(100),
  phone,
  agreed: z.literal(true, { error: "Vui lòng đồng ý với chính sách bảo mật." }),
});
const challengeId = z.string().regex(/^[A-Za-z0-9_-]{43}$/, "Phiên xác thực không hợp lệ.");
export const resendInput = z.object({ challengeId });
export const verifyInput = resendInput.extend({ code: z.string().regex(/^\d{6}$/, "Mã xác thực phải gồm 6 chữ số.") });

const date = z.iso.date("Ngày không hợp lệ.");
export const profileInput = z.object({
  name: required(100), phone: phone.or(z.literal("")),
  birthDate: date.refine((value) => value <= new Date().toISOString().slice(0, 10), "Ngày sinh không thể nằm trong tương lai.").or(z.literal("")),
});
export const addressInput = z.object({ recipient: required(100), phone, address: required(350), isDefault: z.boolean() });
export const productId = z.string().trim().min(1).max(128);
export const favoriteInput = z.object({ productId, favorite: z.boolean() });
export const viewInput = z.object({ productId });
export const userUpdate = z.object({ role: z.enum(["Member", "Staff"]).optional(), locked: z.boolean().optional() })
  .refine(({ role, locked }) => role !== undefined || locked !== undefined, "Vui lòng chọn trạng thái hoặc vai trò.");

export function isStoreLink(value: string) {
  return /^\/(?![\\/])/.test(value) && !/[\\\u0000-\u0020]/.test(value);
}

export function isStoreImage(value: string) {
  if (isStoreLink(value)) return true;
  try {
    const url = new URL(value);
    return url.origin === "https://bizweb.dktcdn.net" && !url.username && !url.password;
  } catch {
    return false;
  }
}

const image = required(500).refine(isStoreImage, "Ảnh cần dùng đường dẫn nội bộ hoặc máy chủ ảnh của cửa hàng.");
export const bannerInput = z.object({
  title: required(150), image, href: required(500).refine(isStoreLink, "Liên kết banner cần trỏ đến trang nội bộ."),
  position: z.number().int().min(0).max(10000), published: z.boolean(),
});
export const articleInput = z.object({
  title: required(150), image, date, author: required(100), excerpt: required(500), body: required(25000), published: z.boolean(),
});
export const pageInput = z.object({ title: required(150), body: required(25000) });
export const pageKey = z.custom<InfoPageKey>((value) => typeof value === "string" && Object.hasOwn(infoPages, value));
export const contactInfoInput = z.object({ address: required(350), phone, email: emailInput, hours: required(150) });
export const contactInput = z.object({
  name: required(100), email: emailInput, phone: phone.or(z.literal("")), message: required(3000),
});
