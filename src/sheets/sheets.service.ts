import { Injectable, NotFoundException } from '@nestjs/common';
import { AuditAction, PieceStatus } from '../../generated/prisma/client';
import {
  formatJalaliDateKey,
  formatJalaliDateString,
  jalaliPartsToUtcDate,
  parseJalaliDateString,
  todayJalaliParts,
} from '../common/jalali-date';
import {
  paginate,
  paginatedResponse,
  serializePiece,
  serializeSheet,
} from '../common/utils';
import { HistoryService } from '../history/history.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSheetDto } from './dto/create-sheet.dto';
import { SteelSheetBarcodeService } from './steel-sheet-barcode.service';

@Injectable()
export class SheetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly historyService: HistoryService,
    private readonly barcodeService: SteelSheetBarcodeService,
  ) {}

  async create(dto: CreateSheetDto, userId: number) {
    const jalaliParts = dto.enteredAt
      ? parseJalaliDateString(dto.enteredAt)!
      : todayJalaliParts();
    const jalaliEntryDate = formatJalaliDateKey(jalaliParts);
    const enteredAt = jalaliPartsToUtcDate(jalaliParts);

    return this.prisma.$transaction(async (tx) => {
      const barcodeInput = this.barcodeService.buildBarcodeInput(
        jalaliEntryDate,
        dto.thickness,
        dto.width,
        dto.height,
      );
      const sequence = await this.barcodeService.resolveNextSequence(
        tx,
        barcodeInput,
      );
      const barcode = this.barcodeService.generateSteelSheetBarcode(
        jalaliEntryDate,
        barcodeInput.thickness,
        barcodeInput.widthMm,
        barcodeInput.heightMm,
        sequence,
      );

      const sheet = await tx.sheet.create({
        data: {
          type: dto.type,
          thickness: dto.thickness,
          width: dto.width,
          height: dto.height,
          jalaliEntryDate,
          enteredAt,
          barcode,
        },
      });

      const initialPiece = await tx.sheetPiece.create({
        data: {
          sheetId: sheet.id,
          width: dto.width,
          height: dto.height,
          status: PieceStatus.AVAILABLE,
        },
      });

      await this.historyService.log(
        {
          action: AuditAction.SHEET_CREATED,
          userId,
          sheetId: sheet.id,
          metadata: {
            type: dto.type,
            thickness: dto.thickness,
            width: dto.width,
            height: dto.height,
            barcode,
            enteredAt: formatJalaliDateString(jalaliParts),
          },
        },
        tx,
      );

      await this.historyService.log(
        {
          action: AuditAction.PIECE_CREATED,
          userId,
          sheetId: sheet.id,
          pieceId: initialPiece.id,
          metadata: {
            width: dto.width,
            height: dto.height,
            initial: true,
          },
        },
        tx,
      );

      return {
        ...serializeSheet(sheet),
        initialPieceId: initialPiece.id,
      };
    });
  }

  async findAll(page = 1, limit = 20, barcode?: string) {
    const {
      skip,
      take,
      page: safePage,
      limit: safeLimit,
    } = paginate(page, limit);
    const where = barcode
      ? { barcode: { contains: barcode, mode: 'insensitive' as const } }
      : undefined;
    const [sheets, total] = await Promise.all([
      this.prisma.sheet.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.sheet.count({ where }),
    ]);

    return paginatedResponse(
      sheets.map(serializeSheet),
      total,
      safePage,
      safeLimit,
    );
  }

  async findOne(id: number) {
    const sheet = await this.prisma.sheet.findUnique({ where: { id } });
    if (!sheet) {
      throw new NotFoundException('Sheet not found');
    }
    return serializeSheet(sheet);
  }

  async findPieces(sheetId: number, page = 1, limit = 20) {
    await this.findOne(sheetId);
    const {
      skip,
      take,
      page: safePage,
      limit: safeLimit,
    } = paginate(page, limit);

    const [pieces, total] = await Promise.all([
      this.prisma.sheetPiece.findMany({
        where: { sheetId },
        skip,
        take,
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.sheetPiece.count({ where: { sheetId } }),
    ]);

    return paginatedResponse(
      pieces.map(serializePiece),
      total,
      safePage,
      safeLimit,
    );
  }

  async findHistory(sheetId: number) {
    await this.findOne(sheetId);
    return this.historyService.findBySheetId(sheetId);
  }

  async remove(id: number) {
    await this.findOne(id);

    await this.prisma.$transaction(async (tx) => {
      const pieces = await tx.sheetPiece.findMany({
        where: { sheetId: id },
        select: { id: true },
      });
      const pieceIds = pieces.map((piece) => piece.id);

      const withdrawals = await tx.withdrawal.findMany({
        where: { sheetId: id },
        select: { id: true },
      });
      const withdrawalIds = withdrawals.map((withdrawal) => withdrawal.id);

      await tx.auditLog.deleteMany({
        where: {
          OR: [
            { sheetId: id },
            ...(pieceIds.length ? [{ pieceId: { in: pieceIds } }] : []),
            ...(withdrawalIds.length
              ? [{ withdrawalId: { in: withdrawalIds } }]
              : []),
          ],
        },
      });

      await tx.withdrawal.deleteMany({ where: { sheetId: id } });

      if (pieceIds.length) {
        await tx.sheetPiece.updateMany({
          where: { sheetId: id },
          data: { parentPieceId: null },
        });
        await tx.sheetPiece.deleteMany({ where: { sheetId: id } });
      }

      await tx.sheet.delete({ where: { id } });
    });

    return { message: 'Sheet deleted successfully' };
  }
}
