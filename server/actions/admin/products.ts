"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { assertPermission, requirePermission } from "@/lib/auth/guards";
import { siteConfig } from "@/lib/config/site-config";
import {
  productInputSchema,
  productVariantInputSchema,
} from "@/lib/validations/schemas";
import { z } from "zod";

type ActionResult =
  | { success: true; id?: string }
  | { success: false; message: string };

function revalidateProductPaths(slug?: string) {
  revalidatePath(siteConfig.routes.admin.products);
  revalidatePath(siteConfig.routes.catalog);
  if (slug) {
    revalidatePath(siteConfig.routes.product(slug));
  }
}

export async function createProduct(input: unknown): Promise<ActionResult> {
  const user = await requirePermission("products.manage");
  assertPermission(user, "products.manage");

  const parsed = productInputSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, message: "Проверьте данные формы." };
  }

  try {
    const product = await prisma.product.create({
      data: {
        ...parsed.data,
        hasSizeOptions: true,
        compareAtPrice: parsed.data.compareAtPrice ?? null,
        weightGrams: parsed.data.weightGrams ?? null,
      },
    });
    revalidateProductPaths(product.slug);
    return { success: true, id: product.id };
  } catch {
    return { success: false, message: "Не удалось создать товар." };
  }
}

export async function updateProduct(input: unknown): Promise<ActionResult> {
  const user = await requirePermission("products.manage");
  assertPermission(user, "products.manage");

  const schema = productInputSchema.omit({ hasSizeOptions: true }).extend({
    id: z.string().min(1),
  });
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { success: false, message: "Проверьте данные формы." };
  }

  const { id, ...data } = parsed.data;

  try {
    const currentProduct = await prisma.product.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!currentProduct) {
      return { success: false, message: "Товар не найден." };
    }
    const product = await prisma.product.update({
      where: { id },
      data: {
        ...data,
        compareAtPrice: data.compareAtPrice ?? null,
        weightGrams: data.weightGrams ?? null,
      },
    });
    revalidateProductPaths(product.slug);
    return { success: true, id: product.id };
  } catch {
    return { success: false, message: "Не удалось обновить товар." };
  }
}

const productOptionsSchema = z.object({
  productId: z.string().min(1),
  hasSizeOptions: z.boolean(),
  sizeSystem: z.string().nullable(), sizeSystemLabel: z.string().nullable(), sizeUnit: z.string().nullable(),
  sizeInstructions: z.string().nullable(), sizeGuide: z.array(z.object({ size: z.string(), equivalent: z.string(), measurement: z.string() })),
  allowCustomSize: z.boolean(), isStandardSize: z.boolean(),
  sizeOptions: z.array(z.object({ label: z.string().trim().min(1), isAvailable: z.boolean(), isStandard: z.boolean(), isCustom: z.boolean(), sortOrder: z.number().int() })),
  attributes: z.record(z.string(), z.string()),
  characteristics: z.array(z.object({ id: z.string().optional(), key: z.string().regex(/^[a-z0-9_-]+$/), name: z.string().min(1), type: z.enum(["TEXT", "NUMBER", "SELECT", "SWATCH", "BOOLEAN"]), unit: z.string().nullable(), options: z.array(z.string()), isVariant: z.boolean(), isRequired: z.boolean(), sortOrder: z.number().int() })),
});

export async function saveProductOptions(input: unknown): Promise<ActionResult> {
  const user = await requirePermission("products.manage");
  assertPermission(user, "products.manage");
  const parsed = productOptionsSchema.safeParse(input);
  if (!parsed.success) return { success: false, message: "Проверьте характеристики и размерную систему." };
  const { productId, characteristics, sizeOptions, ...settings } = parsed.data;
  try {
    const current = await prisma.product.findUnique({ where: { id: productId }, select: { slug: true } });
    if (!current) return { success: false, message: "Товар не найден." };
    if (new Set(sizeOptions.map((item) => item.label)).size !== sizeOptions.length) return { success: false, message: "Размеры должны иметь уникальные значения." };
    if (sizeOptions.filter((item) => item.isStandard).length > 1 || sizeOptions.filter((item) => item.isCustom).length > 1) return { success: false, message: "Укажите не более одного стандартного и индивидуального размера." };
    if (sizeOptions.some((item) => item.isStandard && item.label !== "Стандартный размер") || sizeOptions.some((item) => item.isCustom && item.label !== "Индивидуальный размер")) return { success: false, message: "Проверьте специальные значения размеров." };
    if (sizeOptions.some((item) => (item.label === "Стандартный размер" && !item.isStandard) || (item.label === "Индивидуальный размер" && !item.isCustom))) return { success: false, message: "Специальные размеры включаются отдельными настройками." };
    if (settings.allowCustomSize !== sizeOptions.some((item) => item.isCustom)) return { success: false, message: "Настройка индивидуального размера не совпадает со списком размеров." };
    if (settings.isStandardSize !== sizeOptions.some((item) => item.isStandard)) return { success: false, message: "Настройка стандартного размера не совпадает со списком размеров." };
    if (settings.hasSizeOptions && !sizeOptions.some((item) => item.isAvailable)) return { success: false, message: "Добавьте хотя бы один доступный размер." };
    const keys = characteristics.map((item) => item.key);
    if (new Set(keys).size !== keys.length) return { success: false, message: "Ключи характеристик должны быть уникальными." };
    await prisma.$transaction(async (tx) => {
      await tx.product.update({ where: { id: productId }, data: settings });
      await tx.productSizeOption.deleteMany({ where: { productId } });
      if (sizeOptions.length) await tx.productSizeOption.createMany({ data: sizeOptions.map((item, index) => ({ ...item, productId, sortOrder: index })) });
      const retained = characteristics.flatMap((item) => item.id ? [item.id] : []);
      await tx.productCharacteristic.deleteMany({ where: { productId, ...(retained.length ? { id: { notIn: retained } } : {}) } });
      for (const [index, item] of characteristics.entries()) {
        const data = { key: item.key, name: item.name, type: item.type, unit: item.unit || null, options: item.options, isVariant: item.isVariant, isRequired: item.isRequired, sortOrder: index };
        if (item.id) await tx.productCharacteristic.updateMany({ where: { id: item.id, productId }, data });
        else await tx.productCharacteristic.create({ data: { ...data, productId } });
      }
    });
    revalidateProductPaths(current.slug);
    return { success: true };
  } catch (error) {
    console.error("[saveProductOptions]", error);
    return { success: false, message: "Не удалось сохранить характеристики товара." };
  }
}

export async function deactivateProduct(id: string): Promise<ActionResult> {
  const user = await requirePermission("products.manage");
  assertPermission(user, "products.manage");

  const product = await prisma.product.findUnique({
    where: { id },
    select: { slug: true },
  });
  if (!product) {
    return { success: false, message: "Товар не найден." };
  }

  await prisma.product.update({
    where: { id },
    data: { isActive: false },
  });

  revalidateProductPaths(product.slug);
  return { success: true };
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  const user = await requirePermission("products.manage");
  assertPermission(user, "products.manage");

  const product = await prisma.product.findUnique({
    where: { id },
    include: { _count: { select: { orderItems: true } } },
  });

  if (!product) {
    return { success: false, message: "Товар не найден." };
  }

  if (product._count.orderItems > 0) {
    await prisma.product.update({
      where: { id },
      data: { isActive: false },
    });
    revalidateProductPaths(product.slug);
    return {
      success: false,
      message: "Товар используется в заказах и был деактивирован вместо удаления.",
    };
  }

  await prisma.product.delete({ where: { id } });
  revalidateProductPaths(product.slug);
  return { success: true };
}

const productImagesSchema = z.object({
  productId: z.string().min(1),
  images: z.array(
    z.object({
      mediaId: z.string().min(1),
      alt: z.string().optional(),
      isPrimary: z.boolean().default(false),
      sortOrder: z.number().int().default(0),
    }),
  ),
});

export async function syncProductImages(input: unknown): Promise<ActionResult> {
  const user = await requirePermission("products.manage");
  assertPermission(user, "products.manage");

  const parsed = productImagesSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, message: "Некорректные изображения." };
  }

  const product = await prisma.product.findUnique({
    where: { id: parsed.data.productId },
    select: { slug: true },
  });
  if (!product) {
    return { success: false, message: "Товар не найден." };
  }

  const mediaIds = [...new Set(parsed.data.images.map((image) => image.mediaId))];
  if (mediaIds.length > 0) {
    const existingCount = await prisma.media.count({
      where: { id: { in: mediaIds } },
    });
    if (existingCount !== mediaIds.length) {
      return { success: false, message: "Одно или несколько изображений не найдены." };
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.productImage.deleteMany({
      where: { productId: parsed.data.productId },
    });

    if (parsed.data.images.length > 0) {
      await tx.productImage.createMany({
        data: parsed.data.images.map((image) => ({
          productId: parsed.data.productId,
          mediaId: image.mediaId,
          alt: image.alt,
          isPrimary: image.isPrimary,
          sortOrder: image.sortOrder,
        })),
      });
    }
  });

  revalidateProductPaths(product.slug);
  return { success: true };
}

const variantSchema = productVariantInputSchema.extend({
  id: z.string().optional(),
  productId: z.string().min(1),
});

export async function upsertProductVariant(input: unknown): Promise<ActionResult> {
  const user = await requirePermission("products.manage");
  assertPermission(user, "products.manage");

  const parsed = variantSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, message: "Проверьте данные варианта." };
  }

  const product = await prisma.product.findUnique({
    where: { id: parsed.data.productId },
    select: { slug: true, hasColorOptions: true, characteristics: { select: { key: true, name: true, unit: true, isVariant: true, isRequired: true, type: true, options: true } } },
  });
  if (!product) {
    return { success: false, message: "Товар не найден." };
  }

  const { id, productId, ...data } = parsed.data;
  if (id) {
    const existing = await prisma.productVariant.findUnique({
      where: { id },
      select: { productId: true },
    });
    if (!existing || existing.productId !== productId) {
      return { success: false, message: "Вариант не найден у этого товара." };
    }
  }

  let colorName = data.colorName?.trim() || null;
  const colorHex = data.colorHex?.trim().toUpperCase() || null;
  const optionLabel = data.optionLabel?.trim() || data.name.trim();

  if (product.hasColorOptions && (!colorName || !colorHex)) {
    return {
      success: false,
      message: "Для этого товара укажите цвет и его HEX-код.",
    };
  }
  for (const characteristic of product.characteristics.filter((item) => item.isVariant && item.isRequired)) {
    const value = data.attributes?.[characteristic.key]?.trim();
    const options = Array.isArray(characteristic.options) ? characteristic.options.filter((option): option is string => typeof option === "string") : [];
    if (!value || (options.length > 0 && !options.includes(value))) return { success: false, message: `Укажите характеристику «${characteristic.key}».` };
  }
  for (const characteristic of product.characteristics.filter((item) => item.isVariant)) {
    const value = data.attributes?.[characteristic.key]?.trim();
    const options = Array.isArray(characteristic.options) ? characteristic.options.filter((option): option is string => typeof option === "string") : [];
    if (value && options.length > 0 && !options.includes(value)) return { success: false, message: `Недопустимое значение «${characteristic.key}».` };
  }

  if (product.hasColorOptions || product.characteristics.some((item) => item.isVariant)) {
    const existingVariants = await prisma.productVariant.findMany({
      where: {
        productId,
        ...(id ? { id: { not: id } } : {}),
      },
      select: { id: true, name: true, optionLabel: true, size: true, colorName: true, colorHex: true, attributes: true },
    });
    const existingColor = product.hasColorOptions
      ? existingVariants.find(
          (variant) =>
            variant.colorName?.toLocaleLowerCase() === colorName?.toLocaleLowerCase(),
        )
      : null;
    if (existingColor?.colorName) {
      colorName = existingColor.colorName;
    }
    const duplicate = existingVariants.some(
      (variant) => {
        const oldAttributes = variant.attributes && typeof variant.attributes === "object" && !Array.isArray(variant.attributes) ? variant.attributes as Record<string, unknown> : {};
        return (variant.optionLabel ?? variant.name).toLocaleLowerCase() === optionLabel.toLocaleLowerCase() &&
          (!product.hasColorOptions || variant.colorName?.toLocaleLowerCase() === colorName?.toLocaleLowerCase()) &&
          product.characteristics.filter((item) => item.isVariant).every((item) => (oldAttributes[item.key] ?? "") === (data.attributes?.[item.key] ?? ""));
      },
    );
    if (duplicate) {
      return {
        success: false,
        message: "Такая комбинация размера и цвета уже существует.",
      };
    }
    if (
      product.hasColorOptions &&
      existingColor &&
      existingColor.colorHex?.toUpperCase() !== colorHex
    ) {
      return {
        success: false,
        message: "У каждого варианта одного цвета должен быть одинаковый HEX-код.",
      };
    }
  }

  const name = data.name.trim() || optionLabel || "Вариант";

  if (id) {
    await prisma.productVariant.update({
      where: { id },
      data: {
        ...data,
        name,
        optionLabel,
        colorName,
        colorHex,
        price: data.price ?? null,
        imageId: data.imageId ?? null,
      },
    });
  } else {
    await prisma.productVariant.create({
      data: {
        productId,
        ...data,
        name,
        optionLabel,
        colorName,
        colorHex,
        price: data.price ?? null,
        imageId: data.imageId ?? null,
      },
    });
  }

  revalidateProductPaths(product.slug);
  return { success: true };
}

const variantImagesSchema = z.object({
  variantId: z.string().min(1),
  images: z.array(z.object({
    mediaId: z.string().min(1),
    alt: z.string().optional(),
    isPrimary: z.boolean(),
    sortOrder: z.number().int().nonnegative(),
  })),
});

export async function syncProductVariantImages(input: unknown): Promise<ActionResult> {
  const user = await requirePermission("products.manage");
  assertPermission(user, "products.manage");

  const parsed = variantImagesSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, message: "Проверьте фотографии варианта." };
  }

  const { variantId, images } = parsed.data;
  if (new Set(images.map((image) => image.mediaId)).size !== images.length ||
      images.filter((image) => image.isPrimary).length > 1) {
    return { success: false, message: "Фотографии должны быть уникальны и иметь не более одного главного изображения." };
  }

  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    select: { productId: true, product: { select: { slug: true } } },
  });
  if (!variant) return { success: false, message: "Вариант не найден." };

  const media = await prisma.media.findMany({
    where: { id: { in: images.map((image) => image.mediaId) }, kind: "IMAGE" },
    select: { id: true },
  });
  if (media.length !== images.length) {
    return { success: false, message: "Одно или несколько изображений не найдены." };
  }

  await prisma.$transaction([
    prisma.productVariantImage.deleteMany({ where: { variantId } }),
    ...(images.length ? [prisma.productVariantImage.createMany({
      data: images.map((image, index) => ({
        variantId,
        mediaId: image.mediaId,
        alt: image.alt || null,
        isPrimary: image.isPrimary,
        sortOrder: index,
      })),
    })] : []),
  ]);

  revalidateProductPaths(variant.product.slug);
  return { success: true };
}

export async function deleteProductVariant(variantId: string): Promise<ActionResult> {
  const user = await requirePermission("products.manage");
  assertPermission(user, "products.manage");

  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    include: { product: { select: { slug: true } } },
  });
  if (!variant) {
    return { success: false, message: "Вариант не найден." };
  }

  const orderCount = await prisma.orderItem.count({
    where: { variantId },
  });

  if (orderCount > 0) {
    await prisma.productVariant.update({
      where: { id: variantId },
      data: { isActive: false },
    });
  } else {
    await prisma.productVariant.delete({ where: { id: variantId } });
  }

  revalidateProductPaths(variant.product.slug);
  return { success: true };
}
