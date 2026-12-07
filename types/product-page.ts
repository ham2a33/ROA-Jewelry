import type { MediaRef } from "@/lib/media/types";
import type { Gender } from "@/types/index";

export type ProductPageCategory = {
  id: string;
  name: string;
  slug: string;
};

export type ProductPageImage = {
  id: string;
  alt: string | null;
  isPrimary: boolean;
  sortOrder: number;
  media: MediaRef;
};

export type ProductPageVariant = {
  id: string;
  name: string;
  optionLabel: string | null;
  sku: string;
  price: string | null;
  stock: number;
  size: string | null;
  colorName: string | null;
  colorHex: string | null;
  image: MediaRef | null;
  images: ProductPageImage[];
  attributes: Record<string, string>;
  isActive: boolean;
  sortOrder: number;
};

export type ProductCharacteristic = {
  id: string;
  key: string;
  name: string;
  type: "TEXT" | "NUMBER" | "SELECT" | "SWATCH" | "BOOLEAN";
  unit: string | null;
  options: string[];
  isVariant: boolean;
  isRequired: boolean;
  sortOrder: number;
};

export type ProductSizeGuideRow = {
  size: string;
  equivalent: string;
  measurement: string;
};

export type ProductSizeOption = { id: string; label: string; isAvailable: boolean; isStandard: boolean; isCustom: boolean; sortOrder: number };

export type ProductPageData = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  shortDescription: string | null;
  price: string;
  compareAtPrice: string | null;
  sku: string;
  stock: number;
  material: string | null;
  hallmark: string | null;
  weightGrams: string | null;
  gender: Gender;
  isNew: boolean;
  isBestseller: boolean;
  isFeatured: boolean;
  hasSizeOptions: boolean;
  hasColorOptions: boolean;
  attributes: Record<string, string>;
  characteristics: ProductCharacteristic[];
  sizeSystem: string | null;
  sizeSystemLabel: string | null;
  sizeUnit: string | null;
  sizeInstructions: string | null;
  sizeGuide: ProductSizeGuideRow[];
  allowCustomSize: boolean;
  isStandardSize: boolean;
  sizeOptions: ProductSizeOption[];
  category: ProductPageCategory;
  images: ProductPageImage[];
  variants: ProductPageVariant[];
};
