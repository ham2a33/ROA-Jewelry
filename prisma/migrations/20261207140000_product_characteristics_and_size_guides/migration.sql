CREATE TYPE "ProductCharacteristicType" AS ENUM ('TEXT', 'NUMBER', 'SELECT', 'SWATCH', 'BOOLEAN');

ALTER TABLE "products"
  ADD COLUMN "attributes" JSONB,
  ADD COLUMN "sizeSystem" TEXT,
  ADD COLUMN "sizeSystemLabel" TEXT,
  ADD COLUMN "sizeUnit" TEXT,
  ADD COLUMN "sizeInstructions" TEXT,
  ADD COLUMN "sizeGuide" JSONB,
  ADD COLUMN "allowCustomSize" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "isStandardSize" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "product_characteristics" (
  "id" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "type" "ProductCharacteristicType" NOT NULL DEFAULT 'TEXT',
  "unit" TEXT,
  "options" JSONB,
  "isVariant" BOOLEAN NOT NULL DEFAULT false,
  "isRequired" BOOLEAN NOT NULL DEFAULT false,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "product_characteristics_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "product_characteristics_productId_key_key" ON "product_characteristics"("productId", "key");
CREATE INDEX "product_characteristics_productId_sortOrder_idx" ON "product_characteristics"("productId", "sortOrder");
ALTER TABLE "product_characteristics" ADD CONSTRAINT "product_characteristics_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "order_items" ADD COLUMN "sizeOption" TEXT;
