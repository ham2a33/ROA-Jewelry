-- Give existing, unconfigured products their category's size grid. Products outside these
-- sizing categories and products explicitly marked standard/custom are left unchanged.
WITH category_sizes AS (
  SELECT p."id" AS "productId", c."slug" AS "categorySlug"
  FROM "products" p
  JOIN "categories" c ON c."id" = p."categoryId"
  WHERE c."slug" IN ('koltsa', 'braslety', 'tsepochki')
    AND p."isStandardSize" = false
    AND p."allowCustomSize" = false
    AND NOT EXISTS (
      SELECT 1 FROM "product_size_options" s WHERE s."productId" = p."id"
    )
),
enabled_products AS (
  UPDATE "products" p
  SET "hasSizeOptions" = true,
      "sizeSystem" = CASE cs."categorySlug"
        WHEN 'koltsa' THEN 'RING'
        WHEN 'braslety' THEN 'BRACELET'
        ELSE 'NECKLACE'
      END,
      "sizeSystemLabel" = CASE cs."categorySlug"
        WHEN 'koltsa' THEN 'Сетка колец'
        WHEN 'braslety' THEN 'Длина браслета'
        ELSE 'Длина цепочки'
      END,
      "sizeUnit" = CASE WHEN cs."categorySlug" IN ('braslety', 'tsepochki') THEN 'см' ELSE NULL END,
      "updatedAt" = CURRENT_TIMESTAMP
  FROM category_sizes cs
  WHERE p."id" = cs."productId"
  RETURNING p."id", p."categoryId"
),
defaults AS (
  SELECT ep."id" AS "productId", c."slug" AS "categorySlug", preset."label", preset."sortOrder"
  FROM enabled_products ep
  JOIN "categories" c ON c."id" = ep."categoryId"
  CROSS JOIN LATERAL (
    SELECT value AS "label", ordinal::INTEGER - 1 AS "sortOrder"
    FROM unnest(CASE c."slug"
      WHEN 'koltsa' THEN ARRAY['15','16','17','18','19','20','21','22']
      WHEN 'braslety' THEN ARRAY['15','16','17','18','19','20']
      ELSE ARRAY['40','45','50','55','60']
    END) WITH ORDINALITY AS sizes(value, ordinal)
  ) preset
)
INSERT INTO "product_size_options" (
  "id", "productId", "label", "isAvailable", "isStandard", "isCustom", "sortOrder", "updatedAt"
)
SELECT md5("productId" || '|' || "label"), "productId", "label", true, false, false, "sortOrder", CURRENT_TIMESTAMP
FROM defaults;
