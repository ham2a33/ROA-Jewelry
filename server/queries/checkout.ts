import "server-only";

import { prisma } from "@/lib/db";
import { toMediaRef } from "@/server/queries/mappers";
import { hasMatchingSelectedSize, type CartItem } from "@/types/cart";
import type { CheckoutOrderLine, CheckoutPreview } from "@/types/checkout";
import { requireRuntimeAccess } from "@/server/queries/runtime-access";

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

const checkoutProductSelect = {
  id: true,
  name: true,
  slug: true,
  sku: true,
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
  characteristics: { orderBy: { sortOrder: "asc" }, select: { key: true, name: true, unit: true, isVariant: true, isRequired: true } },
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
      sku: true,
      price: true,
      stock: true,
      isActive: true,
      size: true,
      colorName: true,
      colorHex: true,
      attributes: true,
      image: {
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
} as const;

function pickPrimaryImage(images: ProductImageRecord[]) {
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

type CheckoutProductRecord = {
  id: string;
  name: string;
  sku: string;
  price: { toString(): string };
  stock: number;
  isActive: boolean;
  hasSizeOptions: boolean;
  hasColorOptions: boolean;
  allowCustomSize: boolean;
  sizeUnit: string | null;
  sizeOptions: Array<{ label: string; isAvailable: boolean; isStandard: boolean; isCustom: boolean; sortOrder: number }>;
  characteristics: Array<{ key: string; name: string; unit: string | null; isVariant: boolean; isRequired: boolean }>;
  images: ProductImageRecord[];
  variants: Array<{
    id: string;
    name: string;
    optionLabel: string | null;
    sku: string;
    price: { toString(): string } | null;
    stock: number;
    isActive: boolean;
    size: string | null;
    colorName: string | null;
    colorHex: string | null;
    attributes: unknown;
    image: MediaRecord | null;
  }>;
};

function resolveCheckoutLine(
  item: CartItem,
  product: CheckoutProductRecord | undefined,
): CheckoutOrderLine | null {
  if (!product || !product.isActive) {
    return null;
  }

  const selectedSize = item.size?.trim() || null;

  const variantKey = item.variantId ?? null;
  const variant = variantKey
    ? product.variants.find((entry) => entry.id === variantKey) ?? null
    : null;

  if (variantKey && (!variant || !variant.isActive)) {
    return null;
  }

  if (!hasMatchingSelectedSize(item, product.sizeOptions, product.hasSizeOptions, product.allowCustomSize)) {
    return null;
  }
  if (product.variants.length > 0 && !variant) return null;
  const attributes = variant?.attributes && typeof variant.attributes === "object" && !Array.isArray(variant.attributes) ? variant.attributes as Record<string, unknown> : {};
  if (product.characteristics.some((characteristic) => characteristic.isVariant && characteristic.isRequired && (!item.variantId || !attributes[characteristic.key]))) return null;
  if (
    (product.hasColorOptions && (!variant?.colorName || !variant.colorHex))
  ) {
    return null;
  }

  const availableStock = variant?.stock ?? product.stock;
  if (availableStock <= 0 || item.quantity > availableStock) {
    return null;
  }

  const unitPrice = variant?.price?.toString() ?? product.price.toString();
  const priceNumber = Number(unitPrice);
  const variantName = variant
    ? [
        variant.optionLabel ?? variant.name,
        variant.colorName ? `Цвет: ${variant.colorName}` : null,
        ...product.characteristics.filter((characteristic) => characteristic.isVariant).flatMap((characteristic) => typeof attributes[characteristic.key] === "string" ? [`${characteristic.name}: ${attributes[characteristic.key]}${characteristic.unit ? ` ${characteristic.unit}` : ""}`] : []),
      ]
          .filter(Boolean)
          .join(" · ") || variant.name
    : null;
  const variantImage = variant?.image ? toMediaRef(variant.image) : null;

  return {
    productId: product.id,
    variantId: variant?.id ?? null,
    size: product.hasSizeOptions && selectedSize ? `${selectedSize}${product.sizeUnit ? ` ${product.sizeUnit}` : ""}` : null,
    sizeOption: product.hasSizeOptions ? item.sizeOption?.trim() || selectedSize : null,
    productName: product.name,
    variantName,
    sku: variant?.sku ?? product.sku,
    quantity: item.quantity,
    unitPrice,
    lineTotal: Number.isFinite(priceNumber) ? priceNumber * item.quantity : 0,
    image: variantImage ?? pickPrimaryImage(product.images),
  };
}

export async function buildCheckoutPreview(
  cartItems: CartItem[],
): Promise<CheckoutPreview> {
  await requireRuntimeAccess();
  if (cartItems.length === 0) {
    return {
      lines: [],
      subtotal: 0,
      isValid: false,
      hasUnavailableItems: false,
      hasMissingSize: false,
    };
  }

  const productIds = [...new Set(cartItems.map((item) => item.productId))];
  const products = await prisma.product.findMany({
    where: {
      id: {
        in: productIds,
      },
    },
    select: checkoutProductSelect,
  });

  const productMap = new Map(products.map((product) => [product.id, product]));
  const lines: CheckoutOrderLine[] = [];
  const hasMissingSize = cartItems.some((item) => {
    const product = productMap.get(item.productId);
    return Boolean(product?.hasSizeOptions && (!item.size?.trim() || !item.sizeOption?.trim()));
  });

  for (const item of cartItems) {
    const line = resolveCheckoutLine(item, productMap.get(item.productId));
    if (line) {
      lines.push(line);
    }
  }

  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);

  return {
    lines,
    subtotal,
    isValid: lines.length === cartItems.length && lines.length > 0 && !hasMissingSize,
    hasUnavailableItems: lines.length !== cartItems.length,
    hasMissingSize,
  };
}

export async function generateOrderNumber(): Promise<string> {
  await requireRuntimeAccess();
  const latestOrder = await prisma.order.findFirst({
    orderBy: { createdAt: "desc" },
    select: { orderNumber: true },
  });

  const latestSequence = latestOrder?.orderNumber.match(/(\d+)$/)?.[1];
  const nextSequence = latestSequence ? Number(latestSequence) + 1 : 1;

  return `ROA-${String(nextSequence).padStart(4, "0")}`;
}

export { checkoutProductSelect };
