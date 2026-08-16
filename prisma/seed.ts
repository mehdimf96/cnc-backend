import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  AuditAction,
  PieceStatus,
  PrismaClient,
  UserRole,
  UserStatus,
} from '../generated/prisma/client';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

async function main() {
  const adminUsername = process.env.SEED_ADMIN_USERNAME ?? 'admin';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'Admin123!';
  const adminName = process.env.SEED_ADMIN_NAME ?? 'System Administrator';
  const employeePassword = process.env.SEED_EMPLOYEE_PASSWORD ?? 'Employee123!';

  await prisma.auditLog.deleteMany();
  await prisma.withdrawal.deleteMany();
  await prisma.sheetPiece.deleteMany();
  await prisma.sheet.deleteMany();
  await prisma.user.deleteMany();

  const adminHash = await bcrypt.hash(adminPassword, 10);
  const employeeHash = await bcrypt.hash(employeePassword, 10);

  const admin = await prisma.user.create({
    data: {
      name: adminName,
      username: adminUsername,
      passwordHash: adminHash,
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
    },
  });

  const employees = await Promise.all(
    ['alice', 'bob', 'carol'].map((username, index) =>
      prisma.user.create({
        data: {
          name: `Employee ${username}`,
          username,
          passwordHash: employeeHash,
          role: UserRole.EMPLOYEE,
          status: index === 2 ? UserStatus.INACTIVE : UserStatus.ACTIVE,
        },
      }),
    ),
  );

  const sheetA = await prisma.$transaction(async (tx) => {
    const sheet = await tx.sheet.create({
      data: {
        type: 'STAINLESS',
        thickness: 2,
        width: 100,
        height: 200,
        enteredAt: new Date('2025-01-15'),
      },
    });

    const piece = await tx.sheetPiece.create({
      data: {
        sheetId: sheet.id,
        width: 100,
        height: 200,
        status: PieceStatus.AVAILABLE,
      },
    });

    await tx.auditLog.create({
      data: {
        action: AuditAction.SHEET_CREATED,
        userId: admin.id,
        sheetId: sheet.id,
        metadata: { type: 'STAINLESS', width: 100, height: 200 },
      },
    });

    await tx.auditLog.create({
      data: {
        action: AuditAction.PIECE_CREATED,
        userId: admin.id,
        sheetId: sheet.id,
        pieceId: piece.id,
        metadata: { initial: true, width: 100, height: 200 },
      },
    });

    return { sheet, piece };
  });

  const sheetB = await prisma.$transaction(async (tx) => {
    const sheet = await tx.sheet.create({
      data: {
        type: 'GALVANIZED',
        thickness: 1.5,
        width: 80,
        height: 120,
        enteredAt: new Date('2025-02-01'),
      },
    });

    const piece = await tx.sheetPiece.create({
      data: {
        sheetId: sheet.id,
        width: 80,
        height: 120,
        status: PieceStatus.AVAILABLE,
      },
    });

    return { sheet, piece };
  });

  // Sample withdrawal on sheet A: 100x200 -> withdraw 50x50 -> 50x200 + 50x150
  const withdrawalResult = await prisma.$transaction(async (tx) => {
    await tx.sheetPiece.update({
      where: { id: sheetA.piece.id },
      data: { status: PieceStatus.USED },
    });

    const pieceB = await tx.sheetPiece.create({
      data: {
        sheetId: sheetA.sheet.id,
        parentPieceId: sheetA.piece.id,
        width: 50,
        height: 200,
        status: PieceStatus.AVAILABLE,
      },
    });

    const pieceC = await tx.sheetPiece.create({
      data: {
        sheetId: sheetA.sheet.id,
        parentPieceId: sheetA.piece.id,
        width: 50,
        height: 150,
        status: PieceStatus.AVAILABLE,
      },
    });

    const withdrawal = await tx.withdrawal.create({
      data: {
        sheetId: sheetA.sheet.id,
        sourcePieceId: sheetA.piece.id,
        requestedWidth: 50,
        requestedHeight: 50,
        actualWidth: 50,
        actualHeight: 50,
        rotated: false,
        userId: employees[0].id,
      },
    });

    await tx.auditLog.createMany({
      data: [
        {
          action: AuditAction.PIECE_MARKED_USED,
          userId: employees[0].id,
          sheetId: sheetA.sheet.id,
          pieceId: sheetA.piece.id,
          metadata: { withdrawalId: withdrawal.id },
        },
        {
          action: AuditAction.WITHDRAWAL_CREATED,
          userId: employees[0].id,
          sheetId: sheetA.sheet.id,
          pieceId: sheetA.piece.id,
          withdrawalId: withdrawal.id,
          metadata: { requestedWidth: 50, requestedHeight: 50 },
        },
        {
          action: AuditAction.PIECE_CREATED,
          userId: employees[0].id,
          sheetId: sheetA.sheet.id,
          pieceId: pieceB.id,
          metadata: { parentPieceId: sheetA.piece.id, width: 50, height: 200 },
        },
        {
          action: AuditAction.PIECE_CREATED,
          userId: employees[0].id,
          sheetId: sheetA.sheet.id,
          pieceId: pieceC.id,
          metadata: { parentPieceId: sheetA.piece.id, width: 50, height: 150 },
        },
      ],
    });

    return { withdrawal, pieceB, pieceC };
  });

  console.log('Seed completed:');
  console.log(`  Admin: ${adminUsername} / (from SEED_ADMIN_PASSWORD env)`);
  console.log(`  Employees: alice, bob (active), carol (inactive)`);
  console.log(`  Sheet A id=${sheetA.sheet.id}, remaining pieces: ${withdrawalResult.pieceB.id}, ${withdrawalResult.pieceC.id}`);
  console.log(`  Sheet B id=${sheetB.sheet.id}, piece id=${sheetB.piece.id}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
