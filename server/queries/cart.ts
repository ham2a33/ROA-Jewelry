import "server-only";

import { prisma } from "@/lib/db";
import { mapCartProduct } from "@/server/queries/cart-mappers";
import type { CartProductData } from "@/types/cart";
import { requireRuntimeAccess } from "@/server/queries/runtime-access";

export const cartProductSelect = {
  id: true,
  name: true,
  slug: true,
  price: true,
  compareAtPrice: true,
  stock: true,
  material: true,
  isActive: true,
  hasSizeOptions: true,
  hasColorOptions: true,
  allowCustomSize: true,
  sizeUnit: true,
  sizeOptions: { orderBy: { sortOrder: "asc" }, select: { label: true, isAvailable: true, isStandard: true, isCustom: true, sortOrder: true } },
  category: {
    select: {
      name: true,
    },
  },
  images: {
    select: {
      alt: true,
      isPrimary: true,
      sortOrder: true,
      media: {
        select: {
          id: true,
          url: true,
          alt: true,
          width: true,
          height: true,
          mimeType: true,
        },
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
      price: true,
      stock: true,
      size: true,
      colorName: true,
      colorHex: true,
      isActive: true,
      attributes: true,
    },
  },
  characteristics: {
    orderBy: { sortOrder: "asc" },
    select: { key: true, name: true, unit: true, isVariant: true },
  },
} as const;

export async function getCartProducts(
  productIds: string[],
): Promise<CartProductData[]> {
  await requireRuntimeAccess();
  if (productIds.length === 0) {
    return [];
  }

  try {
    const uniqueIds = [...new Set(productIds)];
    const products = await prisma.product.findMany({
      where: {
        id: {
          in: uniqueIds,
        },
      },
      select: cartProductSelect,
    });

    return products.map(mapCartProduct);
  } catch (error) {
    console.error("[getCartProducts]", error);
    throw error;
  }
}
