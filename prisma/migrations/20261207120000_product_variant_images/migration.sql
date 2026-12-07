CREATE TABLE "product_variant_images" (
    "id" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "mediaId" TEXT NOT NULL,
    "alt" TEXT,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "product_variant_images_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "product_variant_images_variantId_mediaId_key" ON "product_variant_images"("variantId", "mediaId");
CREATE INDEX "product_variant_images_variantId_sortOrder_idx" ON "product_variant_images"("variantId", "sortOrder");
CREATE INDEX "product_variant_images_mediaId_idx" ON "product_variant_images"("mediaId");
ALTER TABLE "product_variant_images" ADD CONSTRAINT "product_variant_images_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_variant_images" ADD CONSTRAINT "product_variant_images_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "media"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
