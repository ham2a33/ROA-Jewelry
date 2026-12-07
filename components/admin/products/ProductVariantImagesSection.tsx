"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { MediaGalleryPicker } from "@/components/admin/media/MediaGalleryPicker";
import { runClientAction } from "@/lib/admin/client-action";
import { syncProductVariantImages } from "@/server/actions/admin/products";
import type { ProductGalleryImage } from "@/types/admin-media";

type Props = { variantId: string; variantName: string; images: ProductGalleryImage[] };

export function ProductVariantImagesSection({ variantId, variantName, images: initialImages }: Props) {
  const router = useRouter();
  const [images, setImages] = useState(initialImages);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function save() {
    startTransition(async () => {
      const result = await runClientAction(() => syncProductVariantImages({
        variantId,
        images: images.map((image, sortOrder) => ({
          mediaId: image.mediaId,
          alt: image.alt,
          isPrimary: image.isPrimary,
          sortOrder,
        })),
      }));
      if (!result.ok) { setMessage(result.message); return; }
      if (!result.value.success) { setMessage(result.value.message); return; }
      setMessage("Фотографии варианта сохранены");
      router.refresh();
    });
  }

  return (
    <MediaGalleryPicker
      allowMultipleUploads
      images={images}
      isSaving={isPending}
      onChange={setImages}
      onSave={async () => save()}
      saveMessage={message}
      showPrimarySection={false}
      title={`Фотографии варианта: ${variantName}`}
    />
  );
}
