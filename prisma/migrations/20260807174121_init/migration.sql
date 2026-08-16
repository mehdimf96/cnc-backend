-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'EMPLOYEE');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "SheetStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "PieceStatus" AS ENUM ('AVAILABLE', 'USED');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('SHEET_CREATED', 'PIECE_CREATED', 'WITHDRAWAL_CREATED', 'PIECE_MARKED_USED', 'USER_CREATED', 'USER_ACTIVATED', 'USER_DEACTIVATED');

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sheets" (
    "id" SERIAL NOT NULL,
    "uuid" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "thickness" DECIMAL(10,2) NOT NULL,
    "width" DECIMAL(10,2) NOT NULL,
    "height" DECIMAL(10,2) NOT NULL,
    "entered_at" TIMESTAMP(3) NOT NULL,
    "status" "SheetStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sheets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sheet_pieces" (
    "id" SERIAL NOT NULL,
    "uuid" TEXT NOT NULL,
    "sheet_id" INTEGER NOT NULL,
    "parent_piece_id" INTEGER,
    "width" DECIMAL(10,2) NOT NULL,
    "height" DECIMAL(10,2) NOT NULL,
    "status" "PieceStatus" NOT NULL DEFAULT 'AVAILABLE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sheet_pieces_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "withdrawals" (
    "id" SERIAL NOT NULL,
    "uuid" TEXT NOT NULL,
    "sheet_id" INTEGER NOT NULL,
    "source_piece_id" INTEGER NOT NULL,
    "requested_width" DECIMAL(10,2) NOT NULL,
    "requested_height" DECIMAL(10,2) NOT NULL,
    "actual_width" DECIMAL(10,2) NOT NULL,
    "actual_height" DECIMAL(10,2) NOT NULL,
    "rotated" BOOLEAN NOT NULL DEFAULT false,
    "user_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "withdrawals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" SERIAL NOT NULL,
    "action" "AuditAction" NOT NULL,
    "user_id" INTEGER,
    "sheet_id" INTEGER,
    "piece_id" INTEGER,
    "withdrawal_id" INTEGER,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "sheets_uuid_key" ON "sheets"("uuid");

-- CreateIndex
CREATE UNIQUE INDEX "sheet_pieces_uuid_key" ON "sheet_pieces"("uuid");

-- CreateIndex
CREATE INDEX "sheet_pieces_status_idx" ON "sheet_pieces"("status");

-- CreateIndex
CREATE INDEX "sheet_pieces_sheet_id_idx" ON "sheet_pieces"("sheet_id");

-- CreateIndex
CREATE UNIQUE INDEX "withdrawals_uuid_key" ON "withdrawals"("uuid");

-- CreateIndex
CREATE INDEX "audit_logs_action_idx" ON "audit_logs"("action");

-- CreateIndex
CREATE INDEX "audit_logs_sheet_id_idx" ON "audit_logs"("sheet_id");

-- CreateIndex
CREATE INDEX "audit_logs_piece_id_idx" ON "audit_logs"("piece_id");

-- AddForeignKey
ALTER TABLE "sheet_pieces" ADD CONSTRAINT "sheet_pieces_sheet_id_fkey" FOREIGN KEY ("sheet_id") REFERENCES "sheets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sheet_pieces" ADD CONSTRAINT "sheet_pieces_parent_piece_id_fkey" FOREIGN KEY ("parent_piece_id") REFERENCES "sheet_pieces"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "withdrawals" ADD CONSTRAINT "withdrawals_sheet_id_fkey" FOREIGN KEY ("sheet_id") REFERENCES "sheets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "withdrawals" ADD CONSTRAINT "withdrawals_source_piece_id_fkey" FOREIGN KEY ("source_piece_id") REFERENCES "sheet_pieces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "withdrawals" ADD CONSTRAINT "withdrawals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_sheet_id_fkey" FOREIGN KEY ("sheet_id") REFERENCES "sheets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_piece_id_fkey" FOREIGN KEY ("piece_id") REFERENCES "sheet_pieces"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_withdrawal_id_fkey" FOREIGN KEY ("withdrawal_id") REFERENCES "withdrawals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
