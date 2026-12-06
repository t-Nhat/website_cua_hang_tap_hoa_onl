import type {
  AccountRole, Address, AddressInput, Article, Banner, ContactInfo, ContactInput,
  ContactMessage, InfoPage, InfoPageKey, ManagedUser, PointsHistory, ProductActivity,
  Profile, PublicContent, Viewer,
} from "./contracts";

export interface AccountRecord extends Viewer {
  passwordHash: string | null;
  googleSubject: string | null;
  verified: boolean;
  locked: boolean;
  authVersion: number;
}

export interface Registration {
  id: string;
  email: string;
  name: string;
  phone: string;
  passwordHash: string;
  otpHash: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
}

export interface AuthRepository {
  findById(id: string): Promise<AccountRecord | null>;
  findByEmail(email: string): Promise<AccountRecord | null>;
  findByGoogleSubject(subject: string): Promise<AccountRecord | null>;
  // Atomically apply the limit per key and window. A false result denies the attempt.
  takeAttempt(key: string, limit: number, windowMs: number): Promise<boolean>;
  createRegistration(registration: Registration): Promise<void>;
  findRegistration(id: string): Promise<Registration | null>;
  // Both updates must match the active hash and enforce the current expiry/budget as applicable.
  failRegistrationAttempt(id: string, otpHash: string, now: number, maxAttempts: number): Promise<void>;
  replaceRegistrationCode(id: string, previousHash: string, next: Pick<Registration, "otpHash" | "expiresAt" | "lastSentAt">): Promise<boolean>;
  // Atomically consume the challenge and create a verified Member. Email remains unique.
  confirmRegistration(id: string, otpHash: string, now: number, maxAttempts: number): Promise<boolean>;
  // Return null on a uniqueness or account-state conflict. Never replace an existing identity.
  createGoogleAccount(input: { email: string; name: string; subject: string }): Promise<AccountRecord | null>;
  linkGoogleAccount(id: string, authVersion: number, subject: string): Promise<AccountRecord | null>;
  revokeSessions(id: string, authVersion: number): Promise<void>;
  listManagedUsers(query: string): Promise<ManagedUser[]>;
  // Atomically target only Member/Staff accounts and increment authVersion on changes.
  updateManagedUser(id: string, updates: { role?: Extract<AccountRole, "Member" | "Staff">; locked?: boolean }): Promise<ManagedUser | null>;
}

export interface AccountRepository {
  getProfile(userId: string): Promise<Profile>;
  updateProfile(userId: string, profile: Profile): Promise<Profile>;
  listAddresses(userId: string): Promise<Address[]>;
  // Scope address lookups to userId and keep the default-address change atomic.
  saveAddress(userId: string, input: AddressInput, addressId?: string): Promise<Address | null>;
  removeAddress(userId: string, addressId: string): Promise<boolean>;
  getPointsHistory(userId: string): Promise<PointsHistory>;
  // Resolve summaries through P's catalog. Updates use an existing product ID and are idempotent.
  getProductActivity(userId: string): Promise<ProductActivity>;
  setFavorite(userId: string, productId: string, favorite: boolean): Promise<ProductActivity>;
  recordProductView(userId: string, productId: string): Promise<ProductActivity>;
}

export interface ContentRepository {
  getPublicContent(): Promise<PublicContent>;
  listBanners(): Promise<Banner[]>;
  saveBanner(input: Omit<Banner, "id">, id?: string): Promise<Banner | null>;
  deleteBanner(id: string): Promise<boolean>;
  listArticles(): Promise<Article[]>;
  saveArticle(input: Omit<Article, "id">, id?: string): Promise<Article | null>;
  deleteArticle(id: string): Promise<boolean>;
  savePage(key: InfoPageKey, input: InfoPage): Promise<InfoPage>;
  saveContact(input: ContactInfo): Promise<ContactInfo>;
  // Atomically allow at most five saved messages per email per hour.
  submitContact(input: ContactInput): Promise<"saved" | "rate_limited">;
  listContactMessages(): Promise<ContactMessage[]>;
}

export interface StoreRepositories {
  auth?: AuthRepository;
  account?: AccountRepository;
  content?: ContentRepository;
}

// The real adapters are connected here once P supplies the project's models.
export const repositories: StoreRepositories = {};
