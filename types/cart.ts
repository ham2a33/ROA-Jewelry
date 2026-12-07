import type { MediaRef } from "@/lib/media/types";

export type CartItem = {
  productId: string;
  quantity: number;
  variantId?: string | null;
  /** Explicitly selected size; optional only for legacy browser cart entries. */
  size?: string | null;
  sizeOption?: string | null;
};

export const CART_STORAGE_KEY = "roa-cart";

export type CartProductVariant = {
  id: string;
  name: string;
  size: string | null;
  colorName: string | null;
  colorHex: string | null;
  price: string | null;
  stock: number;
  isActive: boolean;
  attributes: Record<string, string>;
};

export type CartProductCharacteristic = {
  key: string;
  name: string;
  unit: string | null;
  isVariant: boolean;
};

export function hasMatchingSelectedSize(
  item: Pick<CartItem, "size" | "sizeOption">,
  variant: Pick<CartProductVariant, "size"> | null | undefined,
  allowCustomSize = false,
): boolean {
  const selectedSize = item.size?.trim();
  const selectedOption = item.sizeOption?.trim() || selectedSize;
  if (selectedOption === "Индивидуальный размер") {
    const measurement = Number(selectedSize?.replace(",", "."));
    return Boolean(allowCustomSize && variant?.size?.trim() === selectedOption &&
      Number.isFinite(measurement) && measurement > 0 && measurement <= 500);
  }
  return Boolean(selectedSize && variant?.size?.trim() === selectedOption && selectedSize === selectedOption);
}

export type CartProductData = {
  id: string;
  name: string;
  slug: string;
  price: string;
  compareAtPrice: string | null;
  stock: number;
  material: string | null;
  isActive: boolean;
  hasSizeOptions: boolean;
  hasColorOptions: boolean;
  allowCustomSize: boolean;
  sizeUnit: string | null;
  characteristics: CartProductCharacteristic[];
  image: MediaRef | null;
  categoryName: string;
  variants: CartProductVariant[];
};

export type CartLineStatus = "available" | "out_of_stock" | "unavailable" | "size_required";

export type ResolvedCartLine = {
  key: string;
  cartItem: CartItem;
  product: CartProductData | null;
  variantName: string | null;
  currentPrice: string;
  compareAtPrice: string | null;
  availableStock: number;
  status: CartLineStatus;
};

export function getCartLineKey(item: CartItem): string {
  return `${item.productId}:${item.variantId ?? ""}:${item.sizeOption ?? item.size ?? ""}:${item.size ?? ""}`;
}

export function resolveCartLine(
  item: CartItem,
  products: CartProductData[],
): ResolvedCartLine {
  const product = products.find((entry) => entry.id === item.productId) ?? null;
  const variantKey = item.variantId ?? null;

  if (!product || !product.isActive) {
    return {
      key: getCartLineKey(item),
      cartItem: item,
      product,
      variantName: null,
      currentPrice: "0",
      compareAtPrice: null,
      availableStock: 0,
      status: "unavailable",
    };
  }

  const variant = variantKey
    ? product.variants.find((entry) => entry.id === variantKey) ?? null
    : null;

  if (variantKey && (!variant || !variant.isActive)) {
    return {
      key: getCartLineKey(item),
      cartItem: item,
      product,
      variantName: variant?.name ?? null,
      currentPrice: variant?.price ?? product.price,
      compareAtPrice: product.compareAtPrice,
      availableStock: 0,
      status: "unavailable",
    };
  }

  const selectedSize = item.size?.trim();
  if (!selectedSize) {
    return {
      key: getCartLineKey(item),
      cartItem: item,
      product,
      variantName: variant?.name ?? null,
      currentPrice: variant?.price ?? product.price,
      compareAtPrice: product.compareAtPrice,
      availableStock: 0,
      status: "size_required",
    };
  }

  if (!hasMatchingSelectedSize(item, variant, product.allowCustomSize)) {
    return {
      key: getCartLineKey(item),
      cartItem: item,
      product,
      variantName: variant?.name ?? null,
      currentPrice: variant?.price ?? product.price,
      compareAtPrice: product.compareAtPrice,
      availableStock: 0,
      status: "unavailable",
    };
  }

  if ((product.hasSizeOptions || product.hasColorOptions) && !variant) {
    return {
      key: getCartLineKey(item),
      cartItem: item,
      product,
      variantName: null,
      currentPrice: product.price,
      compareAtPrice: product.compareAtPrice,
      availableStock: 0,
      status: "unavailable",
    };
  }

  if (
    !variant?.size ||
    (product.hasColorOptions && (!variant?.colorName || !variant.colorHex))
  ) {
    return {
      key: getCartLineKey(item),
      cartItem: item,
      product,
      variantName: variant?.name ?? null,
      currentPrice: variant?.price ?? product.price,
      compareAtPrice: product.compareAtPrice,
      availableStock: 0,
      status: "unavailable",
    };
  }

  const availableStock = variant?.stock ?? product.stock;
  const currentPrice = variant?.price ?? product.price;

  return {
    key: getCartLineKey(item),
    cartItem: item,
    product,
    variantName: variant
      ? [
          item.size ? `Размер: ${item.size}${variant.size === "Индивидуальный размер" && product.sizeUnit ? ` ${product.sizeUnit}` : ""}` : null,
          variant.colorName ? `Цвет: ${variant.colorName}` : null,
          ...product.characteristics.filter((characteristic) => characteristic.isVariant).flatMap((characteristic) => {
            const value = variant.attributes[characteristic.key];
            return value ? [`${characteristic.name}: ${value}${characteristic.unit ? ` ${characteristic.unit}` : ""}`] : [];
          }),
        ]
            .filter(Boolean)
            .join(" · ") || variant.name
      : null,
    currentPrice,
    compareAtPrice: product.compareAtPrice,
    availableStock,
    status: availableStock > 0 ? "available" : "out_of_stock",
  };
}

export function calculateCartSubtotal(lines: ResolvedCartLine[]): number {
  return lines.reduce((total, line) => {
    if (line.status !== "available") {
      return total;
    }

    const price = Number(line.currentPrice);
    if (!Number.isFinite(price)) {
      return total;
    }

    return total + price * line.cartItem.quantity;
  }, 0);
}
