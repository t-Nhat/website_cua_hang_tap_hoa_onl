import { CATALOG_PRODUCTS, FLASH_SALE_PRODUCTS, NOODLE_PRODUCTS } from "@/data/mockData";
import type { ActivityProduct } from "./contracts";

export const demoProductSlug = "mi-hao-hao-tom-chua-cay-goi-75g";
export const demoDetailProduct: ActivityProduct = {
  id: "sp-hao-hao",
  slug: demoProductSlug,
  name: "Mì Hảo Hảo tôm chua cay gói 75g",
  price: 5000,
  image: "https://bizweb.dktcdn.net/thumb/large/100/468/279/products/mi-hao-hao-vi-tom-chua-cay-goi-75g-202110110919568290-jfif-1667463961664.jpg?v=1667525958653",
};

export const storefrontProducts = [...FLASH_SALE_PRODUCTS, ...NOODLE_PRODUCTS, ...CATALOG_PRODUCTS, demoDetailProduct];

export function productHref(product: ActivityProduct) {
  return product.slug ? `/products/${encodeURIComponent(product.slug)}` : "/collections/all";
}
