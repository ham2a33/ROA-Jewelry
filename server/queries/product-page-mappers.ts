import "server-only";

import { toMediaRef } from "@/server/queries/mappers";
import type { Gender } from "@/types/index";
import type {
  ProductPageData,
  ProductPageImage,
  ProductPageVariant,
  ProductCharacteristic,
  ProductSizeGuideRow,
} from "@/types/product-page";

type MediaRecord = {
  id: string;
  url: string;
  alt: string | null;
  width: number | null;
  height: number | null;
  mimeType: string;
};

type ProductImageRecord = {
  id: string;
  alt: string | null;
  isPrimary: boolean;
  sortOrder: number;
  media: MediaRecord;
};

type ProductVariantRecord = {
  id: string;
  name: string;
  optionLabel: string | null;
  sku: string;
  price: { toString(): string } | null;
  stock: number;
  size: string | null;
  colorName: string | null;
  colorHex: string | null;
  sortOrder: number;
  isActive: boolean;
  image: MediaRecord | null;
  images: ProductImageRecord[];
  attributes: unknown;
};

function toStringRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).flatMap(([key, entry]) =>
    typeof entry === "string" ? [[key, entry]] : [],
  ));
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
}

function toSizeGuide(value: unknown): ProductSizeGuideRow[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const item = row as Record<string, unknown>;
    if (typeof item.size !== "string" || typeof item.equivalent !== "string" || typeof item.measurement !== "string") return [];
    return [{ size: item.size, equivalent: item.equivalent, measurement: item.measurement }];
  });
}

function sortImages(images: ProductImageRecord[]): ProductPageImage[] {
  return [...images]
    .sort((left, right) => {
      if (left.isPrimary !== right.isPrimary) {
        return left.isPrimary ? -1 : 1;
      }

      return left.sortOrder - right.sortOrder;
    })
    .flatMap((image) => {
      const media = toMediaRef(image.media);
      if (!media) {
        return [];
      }

      return [
        {
          id: image.id,
          alt: image.alt,
          isPrimary: image.isPrimary,
          sortOrder: image.sortOrder,
          media,
        },
      ];
    });
}

function mapVariant(variant: ProductVariantRecord): ProductPageVariant {
  return {
    id: variant.id,
    name: variant.name,
    optionLabel: variant.optionLabel,
    sku: variant.sku,
    price: variant.price?.toString() ?? null,
    stock: variant.stock,
    size: variant.size,
    colorName: variant.colorName,
    colorHex: variant.colorHex,
    image: toMediaRef(variant.image),
    images: sortImages(variant.images),
    attributes: toStringRecord(variant.attributes),
    isActive: variant.isActive,
    sortOrder: variant.sortOrder,
  };
}

export function mapProductPage(product: {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  shortDescription: string | null;
  price: { toString(): string };
  compareAtPrice: { toString(): string } | null;
  sku: string;
  stock: number;
  material: string | null;
  hallmark: string | null;
  weightGrams: { toString(): string } | null;
  gender: Gender;
  isNew: boolean;
  isBestseller: boolean;
  isFeatured: boolean;
  hasSizeOptions: boolean;
  hasColorOptions: boolean;
  attributes: unknown;
  sizeSystem: string | null;
  sizeSystemLabel: string | null;
  sizeUnit: string | null;
  sizeInstructions: string | null;
  sizeGuide: unknown;
  allowCustomSize: boolean;
  isStandardSize: boolean;
  sizeOptions: Array<{ id: string; label: string; isAvailable: boolean; isStandard: boolean; isCustom: boolean; sortOrder: number }>;
  characteristics: Array<{
    id: string;
    key: string;
    name: string;
    type: ProductCharacteristic["type"];
    unit: string | null;
    options: unknown;
    isVariant: boolean;
    isRequired: boolean;
    sortOrder: number;
  }>;
  category: {
    id: string;
    name: string;
    slug: string;
  };
  images: ProductImageRecord[];
  variants: ProductVariantRecord[];
}): ProductPageData {
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description?.trim() || null,
    shortDescription: product.shortDescription?.trim() || null,
    price: product.price.toString(),
    compareAtPrice: product.compareAtPrice?.toString() ?? null,
    sku: product.sku,
    stock: product.stock,
    material: product.material?.trim() || null,
    hallmark: product.hallmark?.trim() || null,
    weightGrams: product.weightGrams?.toString() ?? null,
    gender: product.gender,
    isNew: product.isNew,
    isBestseller: product.isBestseller,
    isFeatured: product.isFeatured,
    hasSizeOptions: product.hasSizeOptions,
    hasColorOptions: product.hasColorOptions,
    attributes: toStringRecord(product.attributes),
    characteristics: product.characteristics.map((item) => ({
      ...item,
      options: toStringArray(item.options),
    })),
    sizeSystem: product.sizeSystem,
    sizeSystemLabel: product.sizeSystemLabel,
    sizeUnit: product.sizeUnit,
    sizeInstructions: product.sizeInstructions,
    sizeGuide: toSizeGuide(product.sizeGuide),
    allowCustomSize: product.allowCustomSize,
    isStandardSize: product.isStandardSize,
    sizeOptions: product.sizeOptions.sort((a, b) => a.sortOrder - b.sortOrder),
    category: {
      id: product.category.id,
      name: product.category.name,
      slug: product.category.slug,
    },
    images: sortImages(product.images),
    variants: product.variants
      .sort((left, right) => left.sortOrder - right.sortOrder)
      .map(mapVariant),
  };
}
