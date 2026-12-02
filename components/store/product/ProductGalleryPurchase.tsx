"use client";

import { useState } from "react";
import { ProductGallery } from "@/components/store/product/ProductGallery";
import { ProductPurchasePanel } from "@/components/store/product/ProductPurchasePanel";
import type { MediaRef } from "@/lib/media/types";
import type { ProductPageData } from "@/types/product-page";

type ProductGalleryPurchaseProps = {
  product: ProductPageData;
  badge?: "SALE" | "NEW" | "HIT" | null;
  storeName: string;
};

export function ProductGalleryPurchase({
  product,
  badge,
  storeName,
}: ProductGalleryPurchaseProps) {
  const [variantImage, setVariantImage] = useState<MediaRef | null>(null);

  return (
    <div className="mt-6 grid gap-10 lg:mt-8 lg:grid-cols-[minmax(0,58%)_minmax(0,42%)] lg:items-start lg:gap-14 xl:gap-16">
      <ProductGallery
        images={product.images}
        productName={product.name}
        variantImage={variantImage}
      />

      <div className="lg:sticky lg:top-28 lg:self-start">
        <p className="font-sans text-[0.6875rem] font-medium uppercase tracking-[0.32em] text-muted-foreground">
          {storeName}
        </p>

        <h1 className="mt-4 font-serif text-[clamp(2rem,4vw,3.25rem)] leading-[1.06] tracking-[0.02em] text-foreground">
          {product.name}
        </h1>

        {product.material ? (
          <p className="mt-2 text-sm text-muted-foreground">{product.material}</p>
        ) : null}

        <div className="mt-8">
          <ProductPurchasePanel
            badge={badge}
            product={product}
            onSelectedVariantImageChange={setVariantImage}
          />
        </div>
      </div>
    </div>
  );
}
