-- Add structured product options without changing or removing existing products,
-- variants, orders, or inventory.
ALTER TABLE "products"
ADD COLUMN "hasSizeOptions" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "hasColorOptions" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "product_variants"
ADD COLUMN "size" TEXT,
ADD COLUMN "colorName" TEXT,
ADD COLUMN "colorHex" TEXT;

CREATE INDEX "product_variants_productId_size_colorName_idx"
ON "product_variants"("productId", "size", "colorName");

ALTER TABLE "order_items"
ADD COLUMN "variantName" TEXT;
