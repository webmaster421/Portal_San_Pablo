-- Add independent header image for category public view.
ALTER TABLE "Category"
ADD COLUMN "headerImageUrl" TEXT;
