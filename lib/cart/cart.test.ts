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
    sizeOptions: [{ label: "18", isAvailable: true, isStandard: false, isCustom: false, sortOrder: 0 }],
    characteristics: [],
    image: null,
    categoryName: "Кольца",
    variants: [],
    ...overrides,
  };
}

test("size-enabled products require an explicit size selection", () => {
  const line = resolveCartLine(
    { productId: "ring-1", quantity: 1 },
    [makeProduct({ hasSizeOptions: true })],
  );

  assert.equal(line.status, "size_required");
  assert.equal(line.availableStock, 0);
  assert.equal(line.variantName, null);
});

test("available product sizes are independent from the legacy variant size field", () => {
  const variant = { size: "18" };
  const availableSizes = [{ label: "18", isAvailable: true, isCustom: false }];
  assert.equal(hasMatchingSelectedSize({ size: "18", sizeOption: "18" }, availableSizes, true), true);
  assert.equal(hasMatchingSelectedSize({ size: "19", sizeOption: "19" }, availableSizes, true), false);
  assert.equal(hasMatchingSelectedSize({}, availableSizes, true), false);
  assert.equal(hasMatchingSelectedSize({ size: "19", sizeOption: "19" }, availableSizes, false), true);
  assert.equal(variant.size, "18"); // The size stored on a variant does not control the selected product size.
  assert.notEqual(
    getCartLineKey({ productId: "ring-1", variantId: "v1", size: "18", quantity: 1 }),
    getCartLineKey({ productId: "ring-1", variantId: "v1", size: "19", quantity: 1 }),
  );
});

test("the same variant can be added with two different independent sizes", () => {
  const product = makeProduct({
    hasSizeOptions: true,
    sizeOptions: ["18", "20"].map((label, sortOrder) => ({ label, sortOrder, isAvailable: true, isStandard: false, isCustom: false })),
    variants: [{ id: "ambra-3ct", name: "Размер: Ambra 3 ct", optionLabel: "Кольцо Ambra 3 ct", size: "legacy-value", colorName: null, colorHex: null, price: "32000", stock: 4, isActive: true, attributes: {} }],
  });
  const eighteen = resolveCartLine({ productId: product.id, variantId: "ambra-3ct", size: "18", sizeOption: "18", quantity: 1 }, [product]);
  const twenty = resolveCartLine({ productId: product.id, variantId: "ambra-3ct", size: "20", sizeOption: "20", quantity: 1 }, [product]);
  assert.equal(eighteen.status, "available");
  assert.equal(twenty.status, "available");
  assert.equal(eighteen.variantName, "Кольцо Ambra 3 ct");
  assert.notEqual(eighteen.key, twenty.key);
});

test("custom sizes require the explicit custom-size option and a valid measurement", () => {
  const options = [{ label: "Индивидуальный размер", isAvailable: true, isCustom: true }];
  assert.equal(hasMatchingSelectedSize({ size: "17,5", sizeOption: "Индивидуальный размер" }, options, true, true), true);
  assert.equal(hasMatchingSelectedSize({ size: "0", sizeOption: "Индивидуальный размер" }, options, true, true), false);
  assert.equal(hasMatchingSelectedSize({ size: "17,5", sizeOption: "Индивидуальный размер" }, options, true, false), false);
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
            optionLabel: "18",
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
    { productId: "ring-1", variantId: "variant-18-silver", size: "18", sizeOption: "18", quantity: 1 },
    [
      makeProduct({
        hasSizeOptions: true,
        hasColorOptions: true,
        variants: [
          {
            id: "variant-18-silver",
            name: "legacy label",
            optionLabel: "Ambra 3 ct",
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
  assert.equal(line.variantName, "Ambra 3 ct · Цвет: Серебро");
});

test("out of stock and disabled combinations cannot be purchased", () => {
  const product = makeProduct({
    hasColorOptions: true,
    variants: [
      {
        id: "gold",
        name: "Золото",
        optionLabel: "Золото",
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
        optionLabel: "Розовое золото",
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
