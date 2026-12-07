import "server-only";

import { prisma } from "@/lib/db";
import { mapProductPage } from "@/server/queries/product-page-mappers";
import type { ProductPageData } from "@/types/product-page";
import { requireRuntimeAccess } from "@/server/queries/runtime-access";

const mediaSelect = {
  id: true,
  url: true,
  alt: true,
  width: true,
  height: true,
  mimeType: true,
} as const;

export const productPageSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  shortDescription: true,
  price: true,
  compareAtPrice: true,
  sku: true,
  stock: true,
  material: true,
  hallmark: true,
  weightGrams: true,
  gender: true,
  isNew: true,
  isBestseller: true,
  isFeatured: true,
  hasSizeOptions: true,
  hasColorOptions: true,
  attributes: true,
  sizeSystem: true,
  sizeSystemLabel: true,
  sizeUnit: true,
  sizeInstructions: true,
  sizeGuide: true,
  allowCustomSize: true,
  isStandardSize: true,
  isActive: true,
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
  images: {
    select: {
      id: true,
      alt: true,
      isPrimary: true,
      sortOrder: true,
      media: {
        select: mediaSelect,
      },
    },
  },
  variants: {
    orderBy: {
      sortOrder: "asc",
    },
    select: {
      id: true,
      name: true,
      optionLabel: true,
      sku: true,
      price: true,
      stock: true,
      size: true,
      colorName: true,
      colorHex: true,
      sortOrder: true,
      isActive: true,
      image: {
        select: mediaSelect,
      },
      images: {
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          alt: true,
          isPrimary: true,
          sortOrder: true,
          media: { select: mediaSelect },
        },
      },
      attributes: true,
    },
  },
  characteristics: {
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      key: true,
      name: true,
      type: true,
      unit: true,
      options: true,
      isVariant: true,
      isRequired: true,
      sortOrder: true,
    },
  },
  sizeOptions: { orderBy: { sortOrder: "asc" }, select: { id: true, label: true, isAvailable: true, isStandard: true, isCustom: true, sortOrder: true } },
} as const;

export async function getProductBySlug(
  slug: string,
): Promise<ProductPageData | null> {
  await requireRuntimeAccess();
  try {
    const product = await prisma.product.findUnique({
      where: { slug },
      select: productPageSelect,
    });

    if (!product || !product.isActive) {
      return null;
    }

    return mapProductPage(product);
  } catch (error) {
    console.error("[getProductBySlug]", error);
    throw error;
  }
}
