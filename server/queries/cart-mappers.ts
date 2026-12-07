import "server-only";

import { toMediaRef } from "@/server/queries/mappers";
import type { CartProductData } from "@/types/cart";

type MediaRecord = {
  id: string;
  url: string;
  alt: string | null;
  width: number | null;
  height: number | null;
  mimeType: string;
};

type ProductImageRecord = {
  alt: string | null;
  isPrimary: boolean;
  sortOrder: number;
  media: MediaRecord;
};

function pickPrimaryImage(images: ProductImageRecord[]): CartProductData["image"] {
  const sorted = [...images].sort((left, right) => {
    if (left.isPrimary !== right.isPrimary) {
      return left.isPrimary ? -1 : 1;
    }

    return left.sortOrder - right.sortOrder;
  });

  const primary = sorted[0];
  if (!primary) {
    return null;
  }

  const mediaRef = toMediaRef(primary.media);
  if (!mediaRef) {
    return null;
  }

  const alt = primary.alt?.trim();
  return alt ? { ...mediaRef, alt } : mediaRef;
}

export function mapCartProduct(product: {
  id: string;
  name: string;
  slug: string;
  price: { toString(): string };
  compareAtPrice: { toString(): string } | null;
  stock: number;
  material: string | null;
  isActive: boolean;
  hasSizeOptions: boolean;
  hasColorOptions: boolean;
  allowCustomSize: boolean;
  sizeUnit: string | null;
  sizeOptions: CartProductData["sizeOptions"];
  characteristics: Array<{ key: string; name: string; unit: string | null; isVariant: boolean }>;
  category: { name: string };
  images: ProductImageRecord[];
  variants: Array<{
    id: string;
    name: string;
    optionLabel: string | null;
    size: string | null;
    colorName: string | null;
    colorHex: string | null;
    price: { toString(): string } | null;
    stock: number;
    isActive: boolean;
    attributes: unknown;
  }>;
}): CartProductData {
  const toAttributes = (value: unknown): Record<string, string> => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).flatMap(([key, entry]) =>
      typeof entry === "string" ? [[key, entry]] : [],
    ));
  };
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    price: product.price.toString(),
    compareAtPrice: product.compareAtPrice?.toString() ?? null,
    stock: product.stock,
    material: product.material?.trim() || null,
    isActive: product.isActive,
    hasSizeOptions: product.hasSizeOptions,
    hasColorOptions: product.hasColorOptions,
    allowCustomSize: product.allowCustomSize,
    sizeUnit: product.sizeUnit,
    sizeOptions: product.sizeOptions,
    characteristics: product.characteristics,
    image: pickPrimaryImage(product.images),
    categoryName: product.category.name,
    variants: product.variants.map((variant) => ({
      id: variant.id,
      name: variant.name,
      optionLabel: variant.optionLabel,
      size: variant.size,
      colorName: variant.colorName,
      colorHex: variant.colorHex,
      price: variant.price?.toString() ?? null,
      stock: variant.stock,
      isActive: variant.isActive,
      attributes: toAttributes(variant.attributes),
    })),
  };
}
