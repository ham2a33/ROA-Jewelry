-- Keep historical order items intact. New order items receive a size from the validated variant.
ALTER TABLE "order_items" ADD COLUMN "size" TEXT;
