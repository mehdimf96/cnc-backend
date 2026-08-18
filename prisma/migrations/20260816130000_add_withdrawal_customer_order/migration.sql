-- AlterTable
ALTER TABLE "withdrawals" ADD COLUMN "customer_name" TEXT NOT NULL DEFAULT '';
ALTER TABLE "withdrawals" ADD COLUMN "order_id" TEXT NOT NULL DEFAULT '';

ALTER TABLE "withdrawals" ALTER COLUMN "customer_name" DROP DEFAULT;
ALTER TABLE "withdrawals" ALTER COLUMN "order_id" DROP DEFAULT;
