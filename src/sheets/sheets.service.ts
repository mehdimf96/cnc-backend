import { Injectable, NotFoundException } from '@nestjs/common';
import { AuditAction, PieceStatus } from '../../generated/prisma/client';
import { paginate, paginatedResponse, serializeSheet } from '../common/utils';
import { HistoryService } from '../history/history.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSheetDto } from './dto/create-sheet.dto';

@Injectable()
export class SheetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly historyService: HistoryService,
  ) {}

  async create(dto: CreateSheetDto, userId: number) {
    return this.prisma.$transaction(async (tx) => {
      const sheet = await tx.sheet.create({
        data: {
          type: dto.type,
          thickness: dto.thickness,
          width: dto.width,
          height: dto.height,
          enteredAt: dto.enteredAt ?? new Date(),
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

  async findAll(page = 1, limit = 20) {
    const {
      skip,
      take,
      page: safePage,
      limit: safeLimit,
    } = paginate(page, limit);
    const [sheets, total] = await Promise.all([
      this.prisma.sheet.findMany({
        skip,
        take,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.sheet.count(),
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

    return paginatedResponse(pieces, total, safePage, safeLimit);
  }

  async findHistory(sheetId: number) {
    await this.findOne(sheetId);
    return this.historyService.findBySheetId(sheetId);
  }
}
