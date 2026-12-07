import { notFound } from "next/navigation";
import { siteConfig } from "@/lib/config/site-config";
import { AdminPageHeader } from "@/components/admin/ui/AdminPageHeader";
import { ProductImagesSection } from "@/components/admin/products/ProductImagesSection";
import { ProductForm } from "@/components/admin/products/ProductForm";
import { ProductVariantsSection } from "@/components/admin/products/ProductVariantsSection";
import { ProductOptionsSection } from "@/components/admin/products/ProductOptionsSection";
import { requirePermission } from "@/lib/auth/guards";
import {
  getAdminCategoriesForSelect,
  getAdminProductById,
} from "@/server/queries/admin/products";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function AdminProductEditPage({ params }: PageProps) {
  await requirePermission("products.manage");
  const { id } = await params;
  const [product, categories] = await Promise.all([
    getAdminProductById(id),
    getAdminCategoriesForSelect(),
  ]);

  if (!product) {
    notFound();
  }

  return (
    <div>
      <AdminPageHeader
        title={product.name}
        breadcrumbs={[
          { label: "Products", href: siteConfig.routes.admin.products },
          { label: product.name },
        ]}
      />
      <ProductForm
        mode="edit"
        categories={categories}
        initialValues={{
          id: product.id,
          name: product.name,
          slug: product.slug,
          description: product.description ?? "",
          shortDescription: product.shortDescription ?? "",
          price: String(product.price),
          compareAtPrice: product.compareAtPrice
            ? String(product.compareAtPrice)
            : "",
          sku: product.sku,
          stock: product.stock,
          material: product.material ?? "",
          hallmark: product.hallmark ?? "",
          weightGrams: product.weightGrams ? String(product.weightGrams) : "",
          categoryId: product.categoryId,
          isNew: product.isNew,
          isBestseller: product.isBestseller,
          isFeatured: product.isFeatured,
          isActive: product.isActive,
          hasSizeOptions: product.hasSizeOptions,
          hasColorOptions: product.hasColorOptions,
          seoTitle: product.seoTitle ?? "",
          seoDescription: product.seoDescription ?? "",
        }}
      />
      <div className="mt-6">
        <ProductImagesSection
          productId={product.id}
          initialImages={product.images.map((image) => ({
            mediaId: image.mediaId,
            url: image.media.url,
            filename: image.media.originalName,
            alt: image.alt ?? undefined,
            isPrimary: image.isPrimary,
            sortOrder: image.sortOrder,
          }))}
        />
      </div>
      <div className="mt-6">
        <ProductOptionsSection productId={product.id} hasSizeOptions={product.hasSizeOptions} sizeOptions={product.sizeOptions} sizeSystem={product.sizeSystem} sizeSystemLabel={product.sizeSystemLabel} sizeUnit={product.sizeUnit} sizeInstructions={product.sizeInstructions} sizeGuide={Array.isArray(product.sizeGuide) ? product.sizeGuide as { size: string; equivalent: string; measurement: string }[] : []} allowCustomSize={product.allowCustomSize} isStandardSize={product.isStandardSize} attributes={product.attributes && typeof product.attributes === "object" && !Array.isArray(product.attributes) ? product.attributes as Record<string, string> : {}} characteristics={product.characteristics} />
      </div>
      <div className="mt-6">
        <ProductVariantsSection
          productId={product.id}
          hasColorOptions={product.hasColorOptions}
          variantAttributes={product.characteristics.filter((item) => item.isVariant).map((item) => ({ key: item.key, name: item.name, unit: item.unit, options: Array.isArray(item.options) ? item.options.filter((value): value is string => typeof value === "string") : [] }))}
          variants={product.variants.map((variant) => ({
            id: variant.id,
            name: variant.name,
            optionLabel: variant.optionLabel ?? variant.name,
            sku: variant.sku,
            price: variant.price ? String(variant.price) : "",
            stock: variant.stock,
            size: variant.size ?? "",
            colorName: variant.colorName ?? "",
            colorHex: variant.colorHex ?? "",
            isActive: variant.isActive,
            image: variant.image
              ? {
                  id: variant.image.id,
                  url: variant.image.url,
                  filename: variant.image.filename,
                  originalName: variant.image.originalName,
                  mimeType: variant.image.mimeType,
                  size: variant.image.size,
                  alt: variant.image.alt,
                }
              : null,
            images: variant.images.map((image) => ({
              mediaId: image.mediaId,
              url: image.media.url,
              filename: image.media.originalName,
              alt: image.alt ?? undefined,
              isPrimary: image.isPrimary,
              sortOrder: image.sortOrder,
            })),
            attributes: variant.attributes && typeof variant.attributes === "object" && !Array.isArray(variant.attributes) ? Object.fromEntries(Object.entries(variant.attributes).filter((entry): entry is [string, string] => typeof entry[1] === "string")) : {},
          }))}
        />
      </div>
    </div>
  );
}
