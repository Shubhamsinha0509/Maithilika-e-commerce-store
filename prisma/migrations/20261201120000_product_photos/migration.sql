-- Products can have several real photos, shown in the gallery in order.
ALTER TABLE "Product" ADD COLUMN "images" TEXT[] DEFAULT ARRAY[]::TEXT[];
