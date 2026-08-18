-- AlterTable
ALTER TABLE "sheets" ADD COLUMN "barcode" TEXT,
ADD COLUMN "jalali_entry_date" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "sheets_barcode_key" ON "sheets"("barcode");
