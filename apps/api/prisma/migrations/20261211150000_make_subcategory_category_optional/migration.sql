-- AlterTable
ALTER TABLE "Subcategory" DROP CONSTRAINT "Subcategory_categoryId_fkey";
ALTER TABLE "Subcategory" ALTER COLUMN "categoryId" DROP NOT NULL;
ALTER TABLE "Subcategory" ADD CONSTRAINT "Subcategory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;
