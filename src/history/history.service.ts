import { Injectable } from '@nestjs/common';
import { AuditAction, Prisma } from '../../generated/prisma/client';
import {
  decimalToNumber,
  serializeAuditLog,
} from '../common/utils';
import {
  jalaliPartsToUtcDateEnd,
  jalaliPartsToUtcDateStart,
  parseJalaliDateString,
} from '../common/jalali-date';
import {
  calculateSteelWeightKg,
  roundWeightKg,
} from '../common/steel-weight';
import { PrismaService } from '../prisma/prisma.service';

export interface AuditLogInput {
  action: AuditAction;
  userId?: number;
  sheetId?: number;
  pieceId?: number;
  withdrawalId?: number;
  metadata?: Prisma.InputJsonValue;
}

export interface HistorySummary {
  enteredWeightKg: number;
  usedWeightKg: number;
  availableWeightKg: number;
}

type HistoryLogRecord = {
  action: AuditAction;
  metadata: Prisma.JsonValue;
  sheet?: { thickness: Prisma.Decimal | number } | null;
};

@Injectable()
export class HistoryService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly auditLogInclude = {
    user: { select: { id: true, name: true, username: true } },
    withdrawal: { select: { customerName: true, orderId: true } },
    sheet: { select: { thickness: true } },
  } as const;

  private readonly inventoryActions: AuditAction[] = [
    AuditAction.SHEET_CREATED,
    AuditAction.WITHDRAWAL_CREATED,
  ];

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
    return logs.map((log) => this.serializeInventoryLog(log));
  }

  async findByPieceId(pieceId: number) {
    const logs = await this.prisma.auditLog.findMany({
      where: { pieceId },
      orderBy: { createdAt: 'desc' },
      include: this.auditLogInclude,
    });
    return logs.map((log) => this.serializeInventoryLog(log));
  }

  async findAll(page = 1, limit = 20, fromDate?: string, toDate?: string) {
    const where = this.buildInventoryWhere(fromDate, toDate);
    const skip = (page - 1) * limit;

    const [data, total, summaryLogs] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: this.auditLogInclude,
      }),
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        select: {
          action: true,
          metadata: true,
          sheet: { select: { thickness: true } },
        },
      }),
    ]);

    return {
      data: data.map((log) => this.serializeInventoryLog(log)),
      total,
      summary: this.buildSummary(summaryLogs),
    };
  }

  private buildInventoryWhere(
    fromDate?: string,
    toDate?: string,
  ): Prisma.AuditLogWhereInput {
    const where: Prisma.AuditLogWhereInput = {
      action: { in: this.inventoryActions },
    };

    if (fromDate || toDate) {
      where.createdAt = {};

      if (fromDate) {
        const parts = parseJalaliDateString(fromDate);
        if (parts) {
          where.createdAt.gte = jalaliPartsToUtcDateStart(parts);
        }
      }

      if (toDate) {
        const parts = parseJalaliDateString(toDate);
        if (parts) {
          where.createdAt.lte = jalaliPartsToUtcDateEnd(parts);
        }
      }
    }

    return where;
  }

  private getLogWeightKg(log: HistoryLogRecord): number | null {
    const metadata = log.metadata;
    if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
      return null;
    }

    const meta = metadata as Record<string, unknown>;

    if (log.action === AuditAction.SHEET_CREATED) {
      const thickness = Number(meta.thickness);
      const width = Number(meta.width);
      const height = Number(meta.height);

      if (
        Number.isFinite(thickness) &&
        Number.isFinite(width) &&
        Number.isFinite(height)
      ) {
        return calculateSteelWeightKg(thickness, width, height);
      }
    }

    if (log.action === AuditAction.WITHDRAWAL_CREATED) {
      const thickness = log.sheet?.thickness
        ? decimalToNumber(log.sheet.thickness)
        : undefined;
      const width = Number(meta.actualWidth);
      const height = Number(meta.actualHeight);

      if (
        thickness != null &&
        Number.isFinite(thickness) &&
        Number.isFinite(width) &&
        Number.isFinite(height)
      ) {
        return calculateSteelWeightKg(thickness, width, height);
      }
    }

    return null;
  }

  private buildSummary(logs: HistoryLogRecord[]): HistorySummary {
    let enteredWeightKg = 0;
    let usedWeightKg = 0;

    for (const log of logs) {
      const weight = this.getLogWeightKg(log);
      if (weight == null) continue;

      if (log.action === AuditAction.SHEET_CREATED) {
        enteredWeightKg += weight;
      } else if (log.action === AuditAction.WITHDRAWAL_CREATED) {
        usedWeightKg += weight;
      }
    }

    enteredWeightKg = roundWeightKg(enteredWeightKg);
    usedWeightKg = roundWeightKg(usedWeightKg);

    return {
      enteredWeightKg,
      usedWeightKg,
      availableWeightKg: roundWeightKg(enteredWeightKg - usedWeightKg),
    };
  }

  private serializeInventoryLog<T extends HistoryLogRecord>(log: T) {
    return {
      ...serializeAuditLog(log),
      weightKg: this.getLogWeightKg(log),
    };
  }
}
