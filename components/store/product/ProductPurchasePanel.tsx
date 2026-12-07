"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useCart } from "@/components/store/cart/CartProvider";
import { FavoriteButton } from "@/components/store/product/FavoriteButton";
import { ProductQuantity } from "@/components/store/product/ProductQuantity";
import { ProductWhatsAppButton } from "@/components/store/product/ProductWhatsAppButton";
import { StoreButton } from "@/components/ui/StoreButton";
import { buildCategoryUrl } from "@/lib/catalog/url";
import { formatPrice } from "@/lib/utils/format-price";
import { cn } from "@/lib/utils/cn";
import type { ProductPageData, ProductPageImage } from "@/types/product-page";

type ProductPurchasePanelProps = {
  product: ProductPageData;
  badge?: "SALE" | "NEW" | "HIT" | null;
  onSelectedVariantImagesChange?: (images: ProductPageImage[] | null) => void;
};

const badgeLabels = {
  SALE: "Sale",
  NEW: "New",
  HIT: "Хит",
} as const;

function uniqueValues(values: Array<string | null>) {
  return [...new Set(values.map((value) => value?.trim()).filter((value): value is string => Boolean(value)))];
}

function hasStockForColor(
  product: ProductPageData,
  colorName: string,
  selectedSize: string | null,
) {
  return product.variants.some(
    (variant) =>
      variant.colorName === colorName &&
      variant.isActive &&
      (!selectedSize || variant.size === selectedSize) &&
      variant.stock > 0,
  );
}

export function ProductPurchasePanel({
  product,
  badge,
  onSelectedVariantImagesChange,
}: ProductPurchasePanelProps) {
  const { addToCart } = useCart();
  const hasStructuredOptions = product.hasSizeOptions || product.hasColorOptions;
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [selectedAttributes, setSelectedAttributes] = useState<Record<string, string>>({});
  const [customSize, setCustomSize] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const selectedVariant = useMemo(() => {
    if (!selectedSize || (product.hasColorOptions && !selectedColor)) return null;
    if (product.characteristics.some((item) => item.isVariant && item.isRequired && !selectedAttributes[item.key])) return null;

    return (
      product.variants.find(
        (variant) =>
          variant.size?.trim() === selectedSize &&
          (!product.hasColorOptions || variant.colorName === selectedColor) &&
          product.characteristics.filter((item) => item.isVariant).every((item) => !selectedAttributes[item.key] || variant.attributes[item.key] === selectedAttributes[item.key]) &&
          variant.isActive && variant.stock > 0,
      ) ?? null
    );
  }, [
    product.hasColorOptions,
    product.characteristics,
    product.variants,
    selectedColor,
    selectedAttributes,
    selectedSize,
  ]);

  const sizeOptions = useMemo(
    () =>
      uniqueValues(product.variants
        .filter((variant) => variant.isActive && variant.stock > 0 &&
          (!product.hasColorOptions || !selectedColor || variant.colorName === selectedColor))
        .map((variant) => variant.size)).sort((a, b) =>
        a.localeCompare(b, "ru", { numeric: true }),
      ),
    [product.hasColorOptions, product.variants, selectedColor],
  );
  const colorOptions = useMemo(() => {
    const colors = new Map<string, { name: string; hex: string }>();
    for (const variant of product.variants) {
      if (variant.colorName && variant.colorHex && !colors.has(variant.colorName)) {
        colors.set(variant.colorName, {
          name: variant.colorName,
          hex: variant.colorHex,
        });
      }
    }
    return [...colors.values()];
  }, [product.variants]);

  const availableStock = selectedVariant?.stock ?? 0;
  const displayPrice = selectedVariant?.price ?? product.price;
  const selectedImages = useMemo(() => {
    if (selectedVariant?.images.length) return selectedVariant.images;
    if (selectedVariant?.image) return [{
      id: `legacy-${selectedVariant.id}`,
      alt: selectedVariant.image.alt,
      isPrimary: true,
      sortOrder: 0,
      media: selectedVariant.image,
    }];
    if (product.hasColorOptions && selectedColor) {
      const colorVariant = product.variants.find(
        (variant) => variant.colorName === selectedColor && variant.isActive,
      );
      if (colorVariant?.images.length) return colorVariant.images;
      if (colorVariant?.image) return [{
        id: `legacy-${colorVariant.id}`,
        alt: colorVariant.image.alt,
        isPrimary: true,
        sortOrder: 0,
        media: colorVariant.image,
      }];
    }
    return null;
  }, [product.hasColorOptions, product.variants, selectedColor, selectedVariant]);
  const compareAtPrice = product.compareAtPrice;
  const hasComparePrice =
    compareAtPrice !== null && Number(compareAtPrice) > Number(displayPrice);
  const isOutOfStock = availableStock <= 0;
  const finalSize = selectedSize === "Индивидуальный размер" ? customSize.trim() : selectedSize;
  const customSizeValid = selectedSize !== "Индивидуальный размер" || (product.allowCustomSize && Number.isFinite(Number(customSize.replace(",", "."))) && Number(customSize.replace(",", ".")) > 0 && Number(customSize.replace(",", ".")) <= 500);
  const requiredAttributesSelected = product.characteristics.filter((item) => item.isVariant && item.isRequired).every((item) => Boolean(selectedAttributes[item.key]));
  const safeQuantity = isOutOfStock
    ? 1
    : Math.min(Math.max(quantity, 1), availableStock);

  useEffect(() => {
    onSelectedVariantImagesChange?.(selectedImages);
  }, [onSelectedVariantImagesChange, selectedImages]);

  useEffect(() => {
    if (!added) {
      return;
    }
    const timeout = window.setTimeout(() => setAdded(false), 2500);
    return () => window.clearTimeout(timeout);
  }, [added]);

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            className="text-sm text-muted-foreground transition-colors duration-200 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/35 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            href={buildCategoryUrl(product.category.slug)}
          >
            {product.category.name}
          </Link>
          {badge ? (
            <span className="rounded-full bg-muted px-2.5 py-1 font-sans text-[0.625rem] font-medium uppercase tracking-[0.12em] text-foreground/70">
              {badgeLabels[badge]}
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
          <span className="font-serif text-[clamp(1.75rem,3vw,2.25rem)] leading-none tracking-[0.02em] text-foreground">
            {formatPrice(displayPrice)}
          </span>
          {hasComparePrice ? (
            <span className="pb-0.5 font-sans text-base text-muted-foreground line-through">
              {formatPrice(compareAtPrice!)}
            </span>
          ) : null}
        </div>

        <p className={cn("text-sm", isOutOfStock ? "text-muted-foreground" : "text-foreground/80")}>
          {!selectedSize
          ? "Пожалуйста, выберите размер товара."
            : product.hasColorOptions && !selectedColor
              ? "Выберите цвет"
            : isOutOfStock
              ? "Нет в наличии"
              : "В наличии"}
        </p>

        {product.shortDescription ? (
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground sm:text-[0.9375rem]">
            {product.shortDescription}
          </p>
        ) : null}
      </div>

      <fieldset className="space-y-3">
        <legend className="font-sans text-xs font-medium tracking-[0.08em] text-muted-foreground">
          Выберите размер{selectedSize ? ` · ${selectedSize}` : ""}
        </legend>
        {sizeOptions.length ? (
          <div className="flex flex-wrap gap-2">
            {sizeOptions.map((size) => {
              const isSelected = size === selectedSize;
              return (
                <button
                  key={size}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => { setSelectedSize(size); setQuantity(1); }}
                  className={cn(
                    "relative min-h-10 min-w-11 border px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
                    isSelected
                      ? "border-foreground bg-foreground text-background"
                      : "border-border/80 bg-transparent text-foreground hover:border-foreground/50",
                  )}
                >
                  {size}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Размеры товара пока не настроены. Пожалуйста, выберите размер товара.
          </p>
        )}
        {!selectedSize ? (
          <p aria-live="polite" className="text-sm text-rose-700">Пожалуйста, выберите размер товара.</p>
        ) : null}
        {selectedSize === "Индивидуальный размер" && product.allowCustomSize ? <label className="block max-w-xs text-sm">Ваш размер<input inputMode="decimal" value={customSize} onChange={(event) => setCustomSize(event.target.value)} className="mt-1 h-10 w-full rounded border px-3" placeholder={product.sizeUnit ? `Например, 17 ${product.sizeUnit}` : "Укажите размер"} />{product.sizeUnit ? <span className="mt-1 block text-xs text-muted-foreground">{product.sizeUnit}</span> : null}</label> : null}
        {product.sizeSystemLabel || product.sizeInstructions || product.sizeGuide.length ? <details className="max-w-lg text-sm"><summary className="cursor-pointer underline">Таблица размеров и инструкция{product.sizeSystemLabel ? ` · ${product.sizeSystemLabel}` : ""}</summary>{product.sizeInstructions ? <p className="mt-2 text-muted-foreground">{product.sizeInstructions}</p> : null}{product.sizeGuide.length ? <div className="mt-2 overflow-x-auto"><table className="w-full text-left"><thead><tr><th>Размер</th><th>Соответствие</th><th>Замер</th></tr></thead><tbody>{product.sizeGuide.map((row, index) => <tr key={`${row.size}-${index}`}><td>{row.size}</td><td>{row.equivalent}</td><td>{row.measurement}</td></tr>)}</tbody></table></div> : null}</details> : null}
      </fieldset>

      {product.hasColorOptions ? (
        <fieldset className="space-y-3">
          <legend className="font-sans text-xs font-medium tracking-[0.08em] text-muted-foreground">
            Цвет{selectedColor ? ` · ${selectedColor}` : ""}
          </legend>
          <div className="flex flex-wrap gap-3">
            {colorOptions.map((color) => {
              const isSelected = color.name === selectedColor;
              const isUnavailable = !hasStockForColor(product, color.name, selectedSize);
              return (
                <button
                  key={color.name}
                  type="button"
                  aria-label={color.name}
                  aria-pressed={isSelected}
                  disabled={isUnavailable}
                  onClick={() => {
                    setSelectedColor(color.name);
                    setSelectedSize(null);
                    setQuantity(1);
                  }}
                  className={cn(
                    "inline-flex h-10 w-10 items-center justify-center rounded-full border transition disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2",
                    isSelected ? "border-foreground" : "border-border/70 hover:border-foreground/50",
                  )}
                  title={color.name}
                >
                  <span
                    aria-hidden="true"
                    className="h-7 w-7 rounded-full border border-black/10"
                    style={{ backgroundColor: color.hex }}
                  />
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      {product.characteristics.filter((item) => item.isVariant).map((characteristic) => {
        const values = characteristic.options.length ? characteristic.options : uniqueValues(product.variants.map((variant) => variant.attributes[characteristic.key] ?? null));
        return <fieldset key={characteristic.id} className="space-y-2"><legend className="text-xs font-medium tracking-wide text-muted-foreground">{characteristic.name}{characteristic.isRequired ? " *" : ""}</legend><div className="flex flex-wrap gap-2">{values.map((value) => <button key={value} type="button" aria-pressed={selectedAttributes[characteristic.key] === value} onClick={() => setSelectedAttributes((current) => ({ ...current, [characteristic.key]: value }))} className={cn("border px-3 py-2 text-sm", selectedAttributes[characteristic.key] === value ? "border-foreground bg-foreground text-background" : "border-border")}>{value}{characteristic.unit ? ` ${characteristic.unit}` : ""}</button>)}</div>{characteristic.isRequired && !selectedAttributes[characteristic.key] ? <p className="text-sm text-rose-700">Выберите: {characteristic.name}</p> : null}</fieldset>;
      })}

      {hasStructuredOptions && product.variants.length === 0 ? (
        <p className="text-sm text-muted-foreground">Варианты товара пока не настроены.</p>
      ) : null}

      <div className="space-y-5 border-t border-border/50 pt-8">
        <ProductQuantity
          disabled={isOutOfStock}
          maxQuantity={availableStock}
          onChange={setQuantity}
          quantity={safeQuantity}
        />

        <StoreButton
          disabled={isOutOfStock || !selectedSize || !finalSize || !customSizeValid || !requiredAttributesSelected || !selectedVariant}
          fullWidth
          onClick={() => {
            addToCart({
              productId: product.id,
              quantity: safeQuantity,
              variantId: selectedVariant?.id ?? null,
              size: finalSize!,
              sizeOption: selectedSize!,
            });
            setAdded(true);
          }}
          type="button"
        >
          {added ? "Добавлено" : "В корзину"}
        </StoreButton>

        {added ? (
          <p aria-live="polite" className="text-center text-sm text-muted-foreground">
            Товар добавлен в корзину
          </p>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <FavoriteButton productId={product.id} productName={product.name} />
            <span className="text-sm text-foreground/80">В избранное</span>
          </div>
        </div>

        <ProductWhatsAppButton productName={product.name} />
      </div>
    </div>
  );
}
