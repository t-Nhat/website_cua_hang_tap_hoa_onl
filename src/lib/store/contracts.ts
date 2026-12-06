export type Role = "Guest" | "Member" | "Staff" | "Admin";
export type AccountRole = Exclude<Role, "Guest">;

export interface Viewer {
  id: string;
  name: string;
  email: string;
  role: AccountRole;
}

export interface Profile {
  name: string;
  phone: string;
  birthDate: string;
}

export interface AddressInput {
  recipient: string;
  phone: string;
  address: string;
  isDefault: boolean;
}

export type Address = AddressInput & { id: string };

export interface PointsHistory {
  balance: number;
  entries: { id: string; date: string; description: string; change: number }[];
}

export interface ProductActivity {
  favorites: string[];
  recent: string[];
  products: ActivityProduct[];
}

export interface ActivityProduct {
  id: string;
  name: string;
  price: number;
  image: string;
  slug?: string;
}

export const infoPages = {
  "gioi-thieu": "Giới thiệu",
  "chinh-sach-bao-mat": "Chính sách bảo mật",
  "chinh-sach-van-chuyen": "Chính sách vận chuyển",
  "chinh-sach-kiem-hang": "Chính sách kiểm hàng",
  "chinh-sach-doi-tra": "Chính sách đổi trả",
} as const;

export type InfoPageKey = keyof typeof infoPages;

export interface Banner {
  id: string;
  title: string;
  image: string;
  href: string;
  position: number;
  published: boolean;
}

export interface Article {
  id: string;
  title: string;
  image: string;
  date: string;
  author: string;
  excerpt: string;
  body: string;
  published: boolean;
}

export interface InfoPage {
  title: string;
  body: string;
}

export interface ContactInfo {
  address: string;
  phone: string;
  email: string;
  hours: string;
}

export interface ContactInput {
  name: string;
  email: string;
  phone: string;
  message: string;
}

export type ContactMessage = ContactInput & { id: string; createdAt: string };
export type ManagedUser = Viewer & { locked: boolean };

export interface PublicContent {
  banners: Banner[];
  articles: Article[];
  pages: Partial<Record<InfoPageKey, InfoPage>>;
  contact: ContactInfo | null;
}
