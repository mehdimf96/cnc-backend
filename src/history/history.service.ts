import { Injectable } from '@nestjs/common';
import { AuditAction, Prisma } from '../../generated/prisma/client';
import { serializeAuditLog } from '../common/utils';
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

  private readonly auditLogInclude = {
    user: { select: { id: true, name: true, username: true } },
    withdrawal: { select: { customerName: true, orderId: true } },
  } as const;

  async log(input: AuditLogInput, tx?: Prisma.TransactionClient) {
    const client = tx ?? this.prisma;
    return client.auditLog.create({ data: input });
  }

  async findBySheetId(sheetId: number) {
    const logs = await this.prisma.auditLog.findMany({
      where: { sheetId },
      orderBy: { createdAt: 'desc' },
      include: this.auditLogInclude,
    });
    return logs.map(serializeAuditLog);
  }

  async findByPieceId(pieceId: number) {
    const logs = await this.prisma.auditLog.findMany({
      where: { pieceId },
      orderBy: { createdAt: 'desc' },
      include: this.auditLogInclude,
    });
    return logs.map(serializeAuditLog);
  }

  async findAll(page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: this.auditLogInclude,
      }),
      this.prisma.auditLog.count(),
    ]);
    return { data: data.map(serializeAuditLog), total };
  }
}
