// Products and services. Pure logic.
import { Data, Product } from "./types";

export const PRODUCT_FILTERS = ["All", "Low stock", "Services"] as const;
export type ProductFilter = (typeof PRODUCT_FILTERS)[number];

/** At or below the warning level, or gone. Services have no stock count and are never low. */
export const isLow = (p: Product) => p.stock !== null && p.stock <= (p.low ?? 0);
export const lowStock = (data: Data) => data.products.filter(isLow).sort((a, b) => a.stock! - b.stock!);

export const productsIn = (data: Data, filter: ProductFilter) =>
  data.products.filter((p) => filter === "All" || (filter === "Low stock" ? isLow(p) : p.stock === null)).sort((a, b) => a.name.localeCompare(b.name));
