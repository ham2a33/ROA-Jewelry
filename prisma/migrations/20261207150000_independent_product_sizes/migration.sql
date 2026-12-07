-- Keep existing variant labels visible after size selection is separated from variants.
ALTER TABLE "product_variants" ADD COLUMN "optionLabel" TEXT;
UPDATE "product_variants"
SET "optionLabel" = "size"
WHERE "optionLabel" IS NULL AND "size" IS NOT NULL;

CREATE TABLE "product_size_options" (
  "id" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "isAvailable" BOOLEAN NOT NULL DEFAULT true,
  "isStandard" BOOLEAN NOT NULL DEFAULT false,
  "isCustom" BOOLEAN NOT NULL DEFAULT false,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "product_size_options_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "product_size_options_productId_label_key" ON "product_size_options"("productId", "label");
CREATE INDEX "product_size_options_productId_isAvailable_sortOrder_idx" ON "product_size_options"("productId", "isAvailable", "sortOrder");
ALTER TABLE "product_size_options" ADD CONSTRAINT "product_size_options_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Only migrate recognizable legacy sizes. Descriptive variant values such as a stone or cut name
-- remain variant labels and are not incorrectly presented as size choices.
WITH legacy_sizes AS (
  SELECT DISTINCT p."id" AS "productId", trim(v."size") AS "label"
  FROM "products" p
  JOIN "product_variants" v ON v."productId" = p."id"
  WHERE p."hasSizeOptions" = true
    AND v."size" IS NOT NULL
    AND (trim(v."size") ~ '^[0-9]+([.,][0-9]+)?$'
      OR trim(v."size") IN ('Стандартный размер', 'Индивидуальный размер'))
),
ordered_sizes AS (
  SELECT "productId", "label",
         row_number() OVER (PARTITION BY "productId" ORDER BY
           CASE WHEN "label" ~ '^[0-9]+([.,][0-9]+)?$' THEN 0 ELSE 1 END,
           replace("label", ',', '.')::numeric NULLS LAST,
           "label") - 1 AS "sortOrder"
  FROM legacy_sizes
)
INSERT INTO "product_size_options" ("id", "productId", "label", "isAvailable", "isStandard", "isCustom", "sortOrder", "updatedAt")
SELECT md5("productId" || '|' || "label"), "productId", "label", true,
       "label" = 'Стандартный размер', "label" = 'Индивидуальный размер', "sortOrder", CURRENT_TIMESTAMP
FROM ordered_sizes;

INSERT INTO "product_size_options" ("id", "productId", "label", "isAvailable", "isStandard", "isCustom", "sortOrder", "updatedAt")
SELECT md5(p."id" || '|Стандартный размер'), p."id", 'Стандартный размер', true, true, false,
       COALESCE((SELECT max(s."sortOrder") + 1 FROM "product_size_options" s WHERE s."productId" = p."id"), 0), CURRENT_TIMESTAMP
FROM "products" p
WHERE p."isStandardSize" = true
  AND NOT EXISTS (SELECT 1 FROM "product_size_options" s WHERE s."productId" = p."id" AND s."label" = 'Стандартный размер');

INSERT INTO "product_size_options" ("id", "productId", "label", "isAvailable", "isStandard", "isCustom", "sortOrder", "updatedAt")
SELECT md5(p."id" || '|Индивидуальный размер'), p."id", 'Индивидуальный размер', true, false, true,
       COALESCE((SELECT max(s."sortOrder") + 1 FROM "product_size_options" s WHERE s."productId" = p."id"), 0), CURRENT_TIMESTAMP
FROM "products" p
WHERE p."allowCustomSize" = true
  AND NOT EXISTS (SELECT 1 FROM "product_size_options" s WHERE s."productId" = p."id" AND s."label" = 'Индивидуальный размер');
