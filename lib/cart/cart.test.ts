import assert from "node:assert/strict";
import test from "node:test";
import { resolveCartLine, type CartProductData } from "../../types/cart";

function makeProduct(
  overrides: Partial<CartProductData> = {},
): CartProductData {
  return {
    id: "ring-1",
    name: "Кольцо",
    slug: "koltso",
    price: "25000",
    compareAtPrice: null,
    stock: 3,
    material: "Серебро",
    isActive: true,
    hasSizeOptions: false,
    hasColorOptions: false,
    image: null,
    categoryName: "Кольца",
    variants: [],
    ...overrides,
  };
}

test("products without option axes keep their existing stock behavior", () => {
  const line = resolveCartLine(
    { productId: "ring-1", quantity: 1 },
    [makeProduct()],
  );

  assert.equal(line.status, "available");
  assert.equal(line.availableStock, 3);
  assert.equal(line.variantName, null);
});

test("configured products cannot enter the cart without a chosen combination", () => {
  const line = resolveCartLine(
    { productId: "ring-1", quantity: 1 },
    [makeProduct({ hasSizeOptions: true })],
  );

  assert.equal(line.status, "unavailable");
  assert.equal(line.availableStock, 0);
});

test("legacy variants without configured option values fail closed", () => {
  const line = resolveCartLine(
    { productId: "ring-1", variantId: "legacy-variant", quantity: 1 },
    [
      makeProduct({
        hasSizeOptions: true,
        variants: [
          {
            id: "legacy-variant",
            name: "18",
            size: null,
            colorName: null,
            colorHex: null,
            price: null,
            stock: 5,
            isActive: true,
          },
        ],
      }),
    ],
  );

  assert.equal(line.status, "unavailable");
  assert.equal(line.availableStock, 0);
});

test("the cart resolves the selected combination and displays its attributes", () => {
  const line = resolveCartLine(
    { productId: "ring-1", variantId: "variant-18-silver", quantity: 1 },
    [
      makeProduct({
        hasSizeOptions: true,
        hasColorOptions: true,
        variants: [
          {
            id: "variant-18-silver",
            name: "legacy label",
            size: "18",
            colorName: "Серебро",
            colorHex: "#C0C0C0",
            price: "27000",
            stock: 2,
            isActive: true,
          },
        ],
      }),
    ],
  );

  assert.equal(line.status, "available");
  assert.equal(line.currentPrice, "27000");
  assert.equal(line.variantName, "Размер: 18 · Цвет: Серебро");
});

test("out of stock and disabled combinations cannot be purchased", () => {
  const product = makeProduct({
    hasColorOptions: true,
    variants: [
      {
        id: "gold",
        name: "Золото",
        size: null,
        colorName: "Золото",
        colorHex: "#D4AF37",
        price: null,
        stock: 0,
        isActive: true,
      },
      {
        id: "rose",
        name: "Розовое золото",
        size: null,
        colorName: "Розовое золото",
        colorHex: "#B76E79",
        price: null,
        stock: 4,
        isActive: false,
      },
    ],
  });

  assert.equal(
    resolveCartLine({ productId: "ring-1", variantId: "gold", quantity: 1 }, [product]).status,
    "out_of_stock",
  );
  assert.equal(
    resolveCartLine({ productId: "ring-1", variantId: "rose", quantity: 1 }, [product]).status,
    "unavailable",
  );
});
