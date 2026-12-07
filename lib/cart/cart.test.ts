import assert from "node:assert/strict";
import test from "node:test";
import { getCartLineKey, hasMatchingSelectedSize, resolveCartLine, type CartProductData } from "../../types/cart";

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
    allowCustomSize: false,
    sizeUnit: null,
    characteristics: [],
    image: null,
    categoryName: "Кольца",
    variants: [],
    ...overrides,
  };
}

test("size-less legacy products are blocked from the cart", () => {
  const line = resolveCartLine(
    { productId: "ring-1", quantity: 1 },
    [makeProduct()],
  );

  assert.equal(line.status, "size_required");
  assert.equal(line.availableStock, 0);
  assert.equal(line.variantName, null);
});

test("selected sizes must match the selected variant and distinguish cart lines", () => {
  const variant = { size: "18" };
  assert.equal(hasMatchingSelectedSize({ size: "18" }, variant), true);
  assert.equal(hasMatchingSelectedSize({ size: "19" }, variant), false);
  assert.equal(hasMatchingSelectedSize({}, variant), false);
  assert.notEqual(
    getCartLineKey({ productId: "ring-1", variantId: "v1", size: "18", quantity: 1 }),
    getCartLineKey({ productId: "ring-1", variantId: "v1", size: "19", quantity: 1 }),
  );
});

test("custom sizes require the explicit custom-size option and a valid measurement", () => {
  const variant = { size: "Индивидуальный размер" };
  assert.equal(hasMatchingSelectedSize({ size: "17,5", sizeOption: "Индивидуальный размер" }, variant, true), true);
  assert.equal(hasMatchingSelectedSize({ size: "0", sizeOption: "Индивидуальный размер" }, variant, true), false);
  assert.equal(hasMatchingSelectedSize({ size: "17,5", sizeOption: "Индивидуальный размер" }, variant, false), false);
});

test("configured products cannot enter the cart without a chosen combination", () => {
  const line = resolveCartLine(
    { productId: "ring-1", quantity: 1 },
    [makeProduct({ hasSizeOptions: true })],
  );

  assert.equal(line.status, "size_required");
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
            attributes: {},
          },
        ],
      }),
    ],
  );

  assert.equal(line.status, "size_required");
  assert.equal(line.availableStock, 0);
});

test("the cart resolves the selected combination and displays its attributes", () => {
  const line = resolveCartLine(
    { productId: "ring-1", variantId: "variant-18-silver", size: "18", quantity: 1 },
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
            attributes: {},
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
        size: "Standard",
        colorName: "Золото",
        colorHex: "#D4AF37",
        price: null,
        stock: 0,
        isActive: true,
        attributes: {},
      },
      {
        id: "rose",
        name: "Розовое золото",
        size: "Standard",
        colorName: "Розовое золото",
        colorHex: "#B76E79",
        price: null,
        stock: 4,
        isActive: false,
        attributes: {},
      },
    ],
  });

  assert.equal(
    resolveCartLine({ productId: "ring-1", variantId: "gold", size: "Standard", quantity: 1 }, [product]).status,
    "out_of_stock",
  );
  assert.equal(
    resolveCartLine({ productId: "ring-1", variantId: "rose", size: "Standard", quantity: 1 }, [product]).status,
    "unavailable",
  );
});
