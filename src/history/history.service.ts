import { Injectable } from '@nestjs/common';
import { AuditAction, Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface AuditLogInput {
  action: AuditAction;
  userId?: number;
  sheetId?: number;
  pieceId?: number;
  withdrawalId?: number;
  metadata?: Prisma.InputJsonValue;
}

@Injectable()
export class HistoryService {
  constructor(private readonly prisma: PrismaService) {}

  async log(input: AuditLogInput, tx?: Prisma.TransactionClient) {
    const client = tx ?? this.prisma;
    return client.auditLog.create({ data: input });
  }

  async findBySheetId(sheetId: number) {
    return this.prisma.auditLog.findMany({
      where: { sheetId },
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, username: true } },
      },
    });
  }

  async findByPieceId(pieceId: number) {
    return this.prisma.auditLog.findMany({
      where: { pieceId },
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, username: true } },
      },
    });
  }

  async findAll(page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, name: true, username: true } },
        },
      }),
      this.prisma.auditLog.count(),
    ]);
    return { data, total };
  }
}
