import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AuditAction,
  PieceStatus,
  Prisma,
  SheetPiece,
} from '../../generated/prisma/client';
import {
  paginate,
  paginatedResponse,
  serializePiece,
  serializeWithdrawal,
} from '../common/utils';
import { CuttingGeometryService } from '../cutting/cutting-geometry.service';
import { HistoryService } from '../history/history.service';
import { PrismaService } from '../prisma/prisma.service';
import { SearchPiecesQueryDto } from './dto/search-pieces.dto';
import { WithdrawPieceDto } from './dto/withdraw-piece.dto';

@Injectable()
export class PiecesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cuttingGeometry: CuttingGeometryService,
    private readonly historyService: HistoryService,
  ) {}

  async findOne(id: number) {
    const piece = await this.prisma.sheetPiece.findUnique({
      where: { id },
      include: { sheet: true },
    });
    if (!piece) {
      throw new NotFoundException('Piece not found');
    }
    return {
      ...serializePiece(piece),
      sheet: {
        id: piece.sheet.id,
        uuid: piece.sheet.uuid,
        type: piece.sheet.type,
        thickness: Number(piece.sheet.thickness),
      },
    };
  }

  async search(query: SearchPiecesQueryDto) {
    const hasThickness = query.thickness != null;
    const hasWidth = query.width != null;
    const hasHeight = query.height != null;

    if (!hasThickness && !hasWidth && !hasHeight) {
      throw new BadRequestException(
        'At least one of thickness, width, or height is required',
      );
    }

    const { page, limit, skip, take } = paginate(query.page, query.limit);
    const dimensionFilter = this.buildDimensionFilter(query);

    const where: Prisma.SheetPieceWhereInput = {
      status: PieceStatus.AVAILABLE,
      ...dimensionFilter,
      sheet: {
        pieces: { some: { status: PieceStatus.AVAILABLE } },
        ...(hasThickness ? { thickness: query.thickness } : {}),
        ...(query.sheetType ? { type: query.sheetType } : {}),
      },
    };

    const [pieces, total] = await Promise.all([
      this.prisma.sheetPiece.findMany({
        where,
        skip,
        take,
        orderBy: [{ width: 'asc' }, { height: 'asc' }],
        include: {
          sheet: {
            select: {
              id: true,
              uuid: true,
              type: true,
              thickness: true,
            },
          },
        },
      }),
      this.prisma.sheetPiece.count({ where }),
    ]);

    const data = pieces.map((piece) => ({
      ...serializePiece(piece),
      sheet: {
        ...piece.sheet,
        thickness: Number(piece.sheet.thickness),
      },
    }));

    return paginatedResponse(data, total, page, limit);
  }

  private buildDimensionFilter(
    query: SearchPiecesQueryDto,
  ): Prisma.SheetPieceWhereInput {
    const hasWidth = query.width != null;
    const hasHeight = query.height != null;

    if (!hasWidth && !hasHeight) {
      return {};
    }

    if (hasWidth && hasHeight) {
      const reqW = query.width!;
      const reqH = query.height!;

      return query.allowRotation
        ? {
            OR: [
              { width: { gte: reqW }, height: { gte: reqH } },
              { width: { gte: reqH }, height: { gte: reqW } },
            ],
          }
        : {
            width: { gte: reqW },
            height: { gte: reqH },
          };
    }

    if (hasWidth) {
      const reqW = query.width!;

      return query.allowRotation
        ? {
            OR: [{ width: { gte: reqW } }, { height: { gte: reqW } }],
          }
        : { width: { gte: reqW } };
    }

    const reqH = query.height!;

    return query.allowRotation
      ? {
          OR: [{ height: { gte: reqH } }, { width: { gte: reqH } }],
        }
      : { height: { gte: reqH } };
  }

  async withdraw(pieceId: number, dto: WithdrawPieceDto, userId: number) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM sheet_pieces WHERE id = ${pieceId} FOR UPDATE`;

      const piece = await tx.sheetPiece.findUnique({
        where: { id: pieceId },
        include: { sheet: true },
      });

      if (!piece) {
        throw new NotFoundException('Piece not found');
      }

      if (piece.status !== PieceStatus.AVAILABLE) {
        throw new ConflictException('Piece is not available for withdrawal');
      }

      const pieceWidth = Number(piece.width);
      const pieceHeight = Number(piece.height);

      const cutResult = this.cuttingGeometry.fitsInside(
        { width: pieceWidth, height: pieceHeight },
        { width: dto.width, height: dto.height },
        dto.allowRotation ?? false,
      );

      if (!cutResult.fits) {
        throw new BadRequestException(
          'Requested dimensions do not fit inside the piece',
        );
      }

      const updateResult = await tx.sheetPiece.updateMany({
        where: { id: pieceId, status: PieceStatus.AVAILABLE },
        data: { status: PieceStatus.USED },
      });

      if (updateResult.count === 0) {
        throw new ConflictException('Piece is no longer available');
      }

      const remainingPieces: SheetPiece[] = [];
      for (const dims of cutResult.remainingPieces) {
        const created = await tx.sheetPiece.create({
          data: {
            sheetId: piece.sheetId,
            parentPieceId: pieceId,
            width: dims.width,
            height: dims.height,
            status: PieceStatus.AVAILABLE,
          },
        });
        remainingPieces.push(created);

        await this.historyService.log(
          {
            action: AuditAction.PIECE_CREATED,
            userId,
            sheetId: piece.sheetId,
            pieceId: created.id,
            metadata: {
              width: dims.width,
              height: dims.height,
              parentPieceId: pieceId,
            },
          },
          tx,
        );
      }

      const withdrawal = await tx.withdrawal.create({
        data: {
          sheetId: piece.sheetId,
          sourcePieceId: pieceId,
          requestedWidth: dto.width,
          requestedHeight: dto.height,
          actualWidth: cutResult.actualWidth,
          actualHeight: cutResult.actualHeight,
          rotated: cutResult.rotated,
          customerName: dto.customerName,
          orderId: dto.orderId,
          userId,
        },
      });

      await this.historyService.log(
        {
          action: AuditAction.PIECE_MARKED_USED,
          userId,
          sheetId: piece.sheetId,
          pieceId,
          withdrawalId: withdrawal.id,
          metadata: { withdrawalId: withdrawal.id },
        },
        tx,
      );

      await this.historyService.log(
        {
          action: AuditAction.WITHDRAWAL_CREATED,
          userId,
          sheetId: piece.sheetId,
          pieceId,
          withdrawalId: withdrawal.id,
          metadata: {
            requestedWidth: dto.width,
            requestedHeight: dto.height,
            actualWidth: cutResult.actualWidth,
            actualHeight: cutResult.actualHeight,
            rotated: cutResult.rotated,
            customerName: dto.customerName,
            orderId: dto.orderId,
            remainingPieceIds: remainingPieces.map((p) => p.id),
          },
        },
        tx,
      );

      return {
        withdrawal: serializeWithdrawal(withdrawal),
        remainingPieces: remainingPieces.map(serializePiece),
      };
    });
  }

  async findHistory(pieceId: number) {
    await this.findOne(pieceId);
    return this.historyService.findByPieceId(pieceId);
  }
}
