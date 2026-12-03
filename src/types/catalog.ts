export interface ProductDTO {
  id: string;
  productId: number;
  sku: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string | null;
  unit: string;
  price: number;
  costPrice: number;
  originalPrice: number | null;
  discountPercent: number;
  image: string;
  images: string[];
  soldCount: number;
  stockQuantity: number;
  sellableStock: number;
  totalStock: number;
  nearExpiryStock: number;
  expiredStock: number;
  isVisible: boolean;
  categoryId: number;
  category: string;
  categorySlug: string;
  brandId: number | null;
  brand: string | null;
  brandSlug: string | null;
  nextFefoBatch: {
    batchId: number;
    batchCode: string;
    manufactureDate: string | null;
    expiryDate: string | null;
    remainingQuantity: number;
    daysLeft: number | null;
    status: string;
  } | null;
  isFlashSale: boolean;
  flashSale: {
    flashSaleId: number;
    flashSaleItemId: number;
    campaignTitle: string;
    salePrice: number;
    originalPrice: number;
    discountPercent: number;
    stockLimit: number;
    soldCount: number;
    endTime: string;
    batchId: number | null;
  } | null;
}

export interface CategoryNodeDTO {
  id: string;
  categoryId: number;
  name: string;
  slug: string;
  image: string | null;
  parentId: number | null;
  productCount: number;
  children: Array<{
    id: string;
    categoryId: number;
    name: string;
    slug: string;
    productCount: number;
  }>;
}

export interface BrandDTO {
  id: string;
  brandId: number;
  name: string;
  slug: string;
  logo: string | null;
  isFeatured: boolean;
  productCount: number;
}
