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
import type { ProductPageData, ProductPageImage, ProductPageVariant } from "@/types/product-page";

type ProductPurchasePanelProps = {
  product: ProductPageData;
  badge?: "SALE" | "NEW" | "HIT" | null;
  onSelectedVariantImagesChange?: (images: ProductPageImage[] | null) => void;
};

const badgeLabels = { SALE: "Sale", NEW: "New", HIT: "Хит" } as const;

function describeVariant(variant: ProductPageVariant, product: ProductPageData) {
  const detailValues = [
    variant.colorName ? `Цвет: ${variant.colorName}` : null,
    ...product.characteristics.filter((item) => item.isVariant).flatMap((item) => {
      const value = variant.attributes[item.key];
      return value ? [`${item.name}: ${value}${item.unit ? ` ${item.unit}` : ""}`] : [];
    }),
  ].filter((value): value is string => Boolean(value));
  const label = variant.optionLabel?.trim() || variant.name;
  return detailValues.length ? `${label} · ${detailValues.join(" · ")}` : label;
}

export function ProductPurchasePanel({ product, badge, onSelectedVariantImagesChange }: ProductPurchasePanelProps) {
  const { addToCart } = useCart();
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [selectedSizeOption, setSelectedSizeOption] = useState<string | null>(null);
  const [customSize, setCustomSize] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const selectedVariant = useMemo(
    () => product.variants.find((variant) => variant.id === selectedVariantId && variant.isActive && variant.stock > 0) ?? null,
    [product.variants, selectedVariantId],
  );
  const selectedSize = product.sizeOptions.find((option) => option.label === selectedSizeOption && option.isAvailable) ?? null;
  const finalSize = selectedSize?.isCustom ? customSize.trim() : selectedSize?.label ?? null;
  const customMeasurement = Number(customSize.replace(",", "."));
  const customSizeValid = !selectedSize?.isCustom || (product.allowCustomSize && Number.isFinite(customMeasurement) && customMeasurement > 0 && customMeasurement <= 500);
  const variantRequired = product.variants.length > 0;
  const variantSelected = !variantRequired || Boolean(selectedVariant);
  const sizeSelected = !product.hasSizeOptions || Boolean(selectedSize && finalSize && customSizeValid);
  const availableStock = selectedVariant?.stock ?? (variantRequired ? 0 : product.stock);
  const displayPrice = selectedVariant?.price ?? product.price;
  const isOutOfStock = availableStock <= 0;
  const safeQuantity = isOutOfStock ? 1 : Math.min(Math.max(quantity, 1), availableStock);
  const selectedImages = useMemo(() => {
    if (selectedVariant?.images.length) return selectedVariant.images;
    if (selectedVariant?.image) return [{ id: `legacy-${selectedVariant.id}`, alt: selectedVariant.image.alt, isPrimary: true, sortOrder: 0, media: selectedVariant.image }];
    return null;
  }, [selectedVariant]);

  useEffect(() => { onSelectedVariantImagesChange?.(selectedImages); }, [onSelectedVariantImagesChange, selectedImages]);
  useEffect(() => {
    if (!added) return;
    const timeout = window.setTimeout(() => setAdded(false), 2500);
    return () => window.clearTimeout(timeout);
  }, [added]);

  const sizeGuideAvailable = Boolean(product.sizeSystemLabel || product.sizeInstructions || product.sizeGuide.length);

  return <div className="space-y-8">
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3"><Link className="text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/35 focus-visible:ring-offset-2" href={buildCategoryUrl(product.category.slug)}>{product.category.name}</Link>{badge ? <span className="rounded-full bg-muted px-2.5 py-1 font-sans text-[0.625rem] font-medium uppercase tracking-[0.12em] text-foreground/70">{badgeLabels[badge]}</span> : null}</div>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2"><span className="font-serif text-[clamp(1.75rem,3vw,2.25rem)] leading-none tracking-[0.02em] text-foreground">{formatPrice(displayPrice)}</span>{product.compareAtPrice && Number(product.compareAtPrice) > Number(displayPrice) ? <span className="pb-0.5 font-sans text-base text-muted-foreground line-through">{formatPrice(product.compareAtPrice)}</span> : null}</div>
      <p className={cn("text-sm", isOutOfStock ? "text-muted-foreground" : "text-foreground/80")}>
        {!variantSelected ? "Пожалуйста, выберите вариант товара." : product.hasSizeOptions && !selectedSize ? "Пожалуйста, выберите размер" : isOutOfStock ? "Нет в наличии" : "В наличии"}
      </p>
      {product.shortDescription ? <p className="max-w-md text-sm leading-relaxed text-muted-foreground sm:text-[0.9375rem]">{product.shortDescription}</p> : null}
    </div>

    {variantRequired ? <fieldset className="space-y-3"><legend className="font-sans text-xs font-medium tracking-[0.08em] text-muted-foreground">Вариант{selectedVariant ? ` · ${describeVariant(selectedVariant, product)}` : ""}</legend><div className="flex flex-wrap gap-2">{product.variants.map((variant) => {
      const selected = variant.id === selectedVariantId;
      const unavailable = !variant.isActive || variant.stock <= 0;
      return <button key={variant.id} type="button" aria-pressed={selected} disabled={unavailable} onClick={() => { setSelectedVariantId(variant.id); setQuantity(1); }} className={cn("min-h-10 max-w-full border px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:cursor-not-allowed disabled:opacity-40", selected ? "border-foreground bg-foreground text-background" : "border-border/80 bg-transparent text-foreground hover:border-foreground/50")}><span className="flex items-center gap-2">{variant.colorHex ? <span aria-hidden="true" className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/20" style={{ backgroundColor: variant.colorHex }}/> : null}<span>{describeVariant(variant, product)}</span></span>{unavailable ? <span className="mt-1 block text-xs">Нет в наличии</span> : null}</button>;
    })}</div>{!selectedVariant ? <p aria-live="polite" className="text-sm text-rose-700">Пожалуйста, выберите вариант товара.</p> : null}</fieldset> : null}

    {product.hasSizeOptions ? <fieldset className="space-y-3"><legend className="flex items-center justify-between gap-3 font-sans text-xs font-medium tracking-[0.08em] text-muted-foreground"><span>Размер{product.sizeUnit ? ` (${product.sizeUnit})` : ""}{selectedSize ? ` · ${selectedSize.label}` : ""}</span>{sizeGuideAvailable ? <a href="#product-size-guide" className="shrink-0 text-xs text-foreground/70 underline underline-offset-4 hover:text-foreground">Таблица размеров</a> : null}</legend>
      {product.sizeOptions.length ? <div className="flex flex-wrap gap-2">{product.sizeOptions.map((option) => <button key={option.id} type="button" aria-pressed={selectedSizeOption === option.label} disabled={!option.isAvailable} onClick={() => { setSelectedSizeOption(option.label); setQuantity(1); }} className={cn("min-h-10 min-w-11 border px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:cursor-not-allowed disabled:opacity-35", selectedSizeOption === option.label ? "border-foreground bg-foreground text-background" : "border-border/80 bg-transparent text-foreground hover:border-foreground/50")}>{option.label}</button>)}</div> : <p className="text-sm text-muted-foreground">Размеры товара ещё не настроены.</p>}
      {!selectedSize ? <p aria-live="polite" className="text-sm text-rose-700">Пожалуйста, выберите размер</p> : null}
      {selectedSize?.isCustom ? <label className="block max-w-xs text-sm">Укажите размер<input inputMode="decimal" value={customSize} onChange={(event) => setCustomSize(event.target.value)} className="mt-1 h-10 w-full rounded border px-3" placeholder={product.sizeUnit ? `Например, 17 ${product.sizeUnit}` : "Ваш размер"}/>{product.sizeUnit ? <span className="mt-1 block text-xs text-muted-foreground">{product.sizeUnit}</span> : null}</label> : null}
      {sizeGuideAvailable ? <details id="product-size-guide" className="max-w-lg scroll-mt-24 text-sm"><summary className="cursor-pointer underline">Таблица размеров и инструкция{product.sizeSystemLabel ? ` · ${product.sizeSystemLabel}` : ""}</summary>{product.sizeInstructions ? <p className="mt-2 text-muted-foreground">{product.sizeInstructions}</p> : null}{product.sizeGuide.length ? <div className="mt-2 overflow-x-auto"><table className="w-full text-left"><thead><tr><th>Размер</th><th>Соответствие</th><th>Замер</th></tr></thead><tbody>{product.sizeGuide.map((row, index) => <tr key={`${row.size}-${index}`}><td>{row.size}</td><td>{row.equivalent}</td><td>{row.measurement}</td></tr>)}</tbody></table></div> : null}</details> : null}
    </fieldset> : null}

    <div className="space-y-5 border-t border-border/50 pt-8"><ProductQuantity disabled={isOutOfStock} maxQuantity={availableStock} onChange={setQuantity} quantity={safeQuantity}/><StoreButton disabled={isOutOfStock || !variantSelected || !sizeSelected} fullWidth onClick={() => { addToCart({ productId: product.id, quantity: safeQuantity, variantId: selectedVariant?.id ?? null, size: product.hasSizeOptions ? finalSize : null, sizeOption: product.hasSizeOptions ? selectedSize?.label ?? null : null }); setAdded(true); }} type="button">{added ? "Добавлено" : "В корзину"}</StoreButton>{added ? <p aria-live="polite" className="text-center text-sm text-muted-foreground">Товар добавлен в корзину</p> : null}<div className="flex flex-col gap-3 sm:flex-row sm:items-center"><div className="flex items-center gap-3"><FavoriteButton productId={product.id} productName={product.name}/><span className="text-sm text-foreground/80">В избранное</span></div></div><ProductWhatsAppButton productName={product.name}/></div>
  </div>;
}
