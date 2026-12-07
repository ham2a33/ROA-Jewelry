"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AdminCard } from "@/components/admin/ui/AdminPageHeader";
import { AdminButton } from "@/components/admin/ui/AdminButton";
import { MediaPickerField } from "@/components/admin/media/MediaPickerField";
import { ProductVariantImagesSection } from "@/components/admin/products/ProductVariantImagesSection";
import { runClientAction } from "@/lib/admin/client-action";
import {
  deleteProductVariant,
  upsertProductVariant,
} from "@/server/actions/admin/products";
import type { AdminMediaPickerValue } from "@/types/admin-media";
import type { ProductGalleryImage } from "@/types/admin-media";

type VariantRow = {
  id?: string;
  name: string;
  sku: string;
  price: string;
  stock: number;
  isActive: boolean;
  size: string;
  colorName: string;
  colorHex: string;
  image: AdminMediaPickerValue;
  images: ProductGalleryImage[];
  attributes: Record<string, string>;
};
type VariantAttribute = { key: string; name: string; unit: string | null; options: string[] };

type ProductVariantsSectionProps = {
  productId: string;
  hasSizeOptions: boolean;
  hasColorOptions: boolean;
  isStandardSize?: boolean;
  variants: VariantRow[];
  variantAttributes?: VariantAttribute[];
};

function emptyVariant(): VariantRow {
  return {
    name: "",
    sku: "",
    price: "",
    stock: 0,
    isActive: true,
    size: "",
    colorName: "",
    colorHex: "#D4AF37",
    image: null,
    images: [],
    attributes: {},
  };
}

function makeVariantName(
  variant: VariantRow,
  hasSizeOptions: boolean,
  hasColorOptions: boolean,
) {
  if (!hasSizeOptions && !hasColorOptions) {
    return variant.name.trim();
  }

  return [
    hasSizeOptions ? `Размер: ${variant.size.trim()}` : null,
    hasColorOptions ? `Цвет: ${variant.colorName.trim()}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function ProductVariantsSection({
  productId,
  hasSizeOptions,
  hasColorOptions,
  isStandardSize = false,
  variants: initialVariants,
  variantAttributes = [],
}: ProductVariantsSectionProps) {
  const router = useRouter();
  const [variants, setVariants] = useState(initialVariants);
  const [draft, setDraft] = useState<VariantRow>(emptyVariant);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const isStructured = hasSizeOptions || hasColorOptions;

  function updateVariant(index: number, patch: Partial<VariantRow>) {
    setVariants((current) =>
      current.map((variant, rowIndex) =>
        rowIndex === index ? { ...variant, ...patch } : variant,
      ),
    );
  }

  function saveVariant(variant: VariantRow, onSuccess?: () => void) {
    setMessage(null);
    startTransition(async () => {
      const actionResult = await runClientAction(() =>
        upsertProductVariant({
          ...variant,
          name: makeVariantName(variant, hasSizeOptions, hasColorOptions),
          productId,
          price: variant.price || null,
          size: hasSizeOptions ? (isStandardSize ? "Стандартный размер" : variant.size.trim()) : null,
          colorName: hasColorOptions ? variant.colorName.trim() : null,
          colorHex: hasColorOptions ? variant.colorHex.trim() : null,
          imageId: variant.image?.id ?? null,
        }),
      );
      if (!actionResult.ok) {
        setMessage(actionResult.message);
        return;
      }
      if (!actionResult.value.success) {
        setMessage(actionResult.value.message);
        return;
      }
      setMessage("Вариант сохранён");
      onSuccess?.();
      router.refresh();
    });
  }

  function saveImage(variant: VariantRow, image: AdminMediaPickerValue) {
    if (!variant.id) {
      return;
    }
    const updated = { ...variant, image };
    setVariants((rows) =>
      rows.map((row) => (row.id === variant.id ? updated : row)),
    );
    saveVariant(updated);
  }

  function removeVariant(variantId: string) {
    if (!confirm("Удалить комбинацию?")) {
      return;
    }
    startTransition(async () => {
      const actionResult = await runClientAction(() =>
        deleteProductVariant(variantId),
      );
      if (!actionResult.ok) {
        setMessage(actionResult.message);
        return;
      }
      if (!actionResult.value.success) {
        setMessage(actionResult.value.message);
        return;
      }
      setVariants((current) => current.filter((item) => item.id !== variantId));
      setMessage("Комбинация удалена");
      router.refresh();
    });
  }

  function renderVariantEditor(variant: VariantRow, index?: number) {
    const isDraft = index === undefined;
    const update = (patch: Partial<VariantRow>) =>
      isDraft
        ? setDraft((current) => ({ ...current, ...patch }))
        : updateVariant(index, patch);

    return (
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
        {variantAttributes.map((attribute) => <label key={attribute.key} className="text-xs text-neutral-600">{attribute.name}{attribute.options.length ? <select value={variant.attributes[attribute.key] ?? ""} onChange={(event) => update({ attributes: { ...variant.attributes, [attribute.key]: event.target.value } })} className="mt-1 h-9 w-full rounded border px-2 text-sm"> <option value="">Выберите</option>{attribute.options.map((option) => <option key={option}>{option}</option>)}</select> : <input value={variant.attributes[attribute.key] ?? ""} onChange={(event) => update({ attributes: { ...variant.attributes, [attribute.key]: event.target.value } })} className="mt-1 h-9 w-full rounded border px-2 text-sm" />}</label>)}
        {hasSizeOptions ? (
          <label className="text-xs text-neutral-600">
            Размер
            <input
              value={isStandardSize ? "Стандартный размер" : variant.size}
              readOnly={isStandardSize}
              onChange={(event) => update({ size: event.target.value })}
              placeholder="Например, 18"
              className="mt-1 h-9 w-full rounded-md border border-neutral-200 px-3 text-sm text-neutral-900"
            />
          </label>
        ) : null}
        {hasColorOptions ? (
          <>
            <label className="text-xs text-neutral-600">
              Цвет
              <input
                value={variant.colorName}
                onChange={(event) => update({ colorName: event.target.value })}
                placeholder="Серебро"
                className="mt-1 h-9 w-full rounded-md border border-neutral-200 px-3 text-sm text-neutral-900"
              />
            </label>
            <label className="text-xs text-neutral-600">
              HEX цвета
              <div className="mt-1 flex gap-2">
                <input
                  type="color"
                  aria-label="Выбрать цвет"
                  value={/^#[\da-fA-F]{6}$/.test(variant.colorHex) ? variant.colorHex : "#D4AF37"}
                  onChange={(event) => update({ colorHex: event.target.value.toUpperCase() })}
                  className="h-9 w-10 cursor-pointer rounded border border-neutral-200 bg-white p-1"
                />
                <input
                  value={variant.colorHex}
                  onChange={(event) => update({ colorHex: event.target.value.toUpperCase() })}
                  placeholder="#D4AF37"
                  className="h-9 min-w-0 flex-1 rounded-md border border-neutral-200 px-3 text-sm text-neutral-900"
                />
              </div>
            </label>
          </>
        ) : null}
        {!isStructured ? (
          <label className="text-xs text-neutral-600">
            Вариант
            <input
              value={variant.name}
              onChange={(event) => update({ name: event.target.value })}
              placeholder="Например, 18 или серебро"
              className="mt-1 h-9 w-full rounded-md border border-neutral-200 px-3 text-sm text-neutral-900"
            />
          </label>
        ) : null}
        <label className="text-xs text-neutral-600">
          SKU
          <input
            value={variant.sku}
            onChange={(event) => update({ sku: event.target.value })}
            placeholder="SKU варианта"
            className="mt-1 h-9 w-full rounded-md border border-neutral-200 px-3 text-sm text-neutral-900"
          />
        </label>
        <label className="text-xs text-neutral-600">
          Цена (пусто = цена товара)
          <input
            value={variant.price}
            onChange={(event) => update({ price: event.target.value })}
            placeholder="Цена"
            className="mt-1 h-9 w-full rounded-md border border-neutral-200 px-3 text-sm text-neutral-900"
          />
        </label>
        <label className="text-xs text-neutral-600">
          Остаток
          <input
            type="number"
            min={0}
            value={variant.stock}
            onChange={(event) => update({ stock: Number(event.target.value) })}
            className="mt-1 h-9 w-full rounded-md border border-neutral-200 px-3 text-sm text-neutral-900"
          />
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-neutral-700">
          <input
            type="checkbox"
            checked={variant.isActive}
            onChange={(event) => update({ isActive: event.target.checked })}
          />
          Активен
        </label>
        {isDraft ? (
          <AdminButton
            size="sm"
            disabled={isPending}
            onClick={() =>
              saveVariant(draft, () => setDraft(emptyVariant()))
            }
          >
            Добавить комбинацию
          </AdminButton>
        ) : (
          <div className="flex items-end gap-2">
            <AdminButton
              size="sm"
              variant="secondary"
              disabled={isPending}
              onClick={() => saveVariant(variant)}
            >
              Сохранить
            </AdminButton>
            {variant.id ? (
              <AdminButton
                size="sm"
                variant="danger"
                disabled={isPending}
                onClick={() => removeVariant(variant.id!)}
              >
                Удалить
              </AdminButton>
            ) : null}
          </div>
        )}
      </div>
    );
  }

  return (
    <AdminCard title={isStructured ? "Размеры, цвета и наличие" : "Варианты товара"}>
      <div className="space-y-5">
        <p className="text-sm text-neutral-600">
          {hasSizeOptions
            ? "Добавьте отдельный вариант для каждого доступного размера. Для одноразмерного украшения укажите «Стандартный размер». При выборе цвета задайте варианты для каждой комбинации размера и цвета."
            : "Чтобы товар можно было купить, включите «Размеры товара» в основных данных и добавьте здесь размер для каждого варианта. Существующие варианты можно дополнить, не создавая отдельную систему размеров."}
        </p>

        {variants.map((variant, index) => (
          <div
            key={variant.id ?? variant.sku}
            className="space-y-4 border-b border-neutral-200 pb-5 last:border-b-0"
          >
            {renderVariantEditor(variant, index)}
            {variant.id ? (
              <ProductVariantImagesSection
                images={variant.images}
                variantId={variant.id}
                variantName={variant.name}
              />
            ) : null}
            {variant.id ? (
              <MediaPickerField
                label={hasColorOptions ? "Фото этого цвета (необязательно)" : "Фото варианта (необязательно)"}
                value={variant.image}
                onChange={(image) => saveImage(variant, image)}
                uploadLabel="Загрузить фото"
                libraryLabel="Выбрать из Media"
                aspectClassName="aspect-square max-w-[140px]"
              />
            ) : null}
          </div>
        ))}

        <div className="rounded-md border border-dashed border-neutral-300 p-4">
          <h3 className="mb-3 text-sm font-medium text-neutral-800">
            {isStructured ? "Новая комбинация" : "Новый вариант"}
          </h3>
          {renderVariantEditor(draft)}
        </div>
        {message ? <p aria-live="polite" className="text-sm text-neutral-600">{message}</p> : null}
      </div>
    </AdminCard>
  );
}
