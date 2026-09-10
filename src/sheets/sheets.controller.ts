import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UserRole } from '../../generated/prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PaginationQueryDto } from '../common/pagination.dto';
import { ListSheetsQueryDto } from './dto/list-sheets-query.dto';
import {
  AuditLogResponseDto,
  CreateSheetResponseDto,
  MessageResponseDto,
  PaginatedPiecesResponseDto,
  PaginatedSheetsResponseDto,
  SheetResponseDto,
} from '../common/swagger/api-responses.dto';
import { CreateSheetDto } from './dto/create-sheet.dto';
import { SheetsService } from './sheets.service';

@ApiTags('sheets')
@ApiBearerAuth()
@Controller('sheets')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.EMPLOYEE)
export class SheetsController {
  constructor(private readonly sheetsService: SheetsService) {}

  @Post()
  @ApiOperation({
    summary: 'Register a new steel sheet in inventory',
    description: `
Registers an original steel sheet as it entered the warehouse.

**Who can call:** ADMIN and EMPLOYEE

**Request body:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| \`type\` | string | yes | Steel type — must be ST37, ST52, or CK45 |
| \`thickness\` | number | yes | Thickness in mm (> 0) |
| \`width\` | number | yes | Original width in mm (> 0) — **never changes** after creation |
| \`height\` | number | yes | Original height (length) in mm (> 0) — **never changes** after creation |
| \`enteredAt\` | string | no | Warehouse entry date in Jalali format \`YYYY/MM/DD\` (defaults to today) |

**What happens automatically:**
1. A Sheet record is created with a generated UUID and a unique barcode string
2. One AVAILABLE SheetPiece is created at the full sheet size

**Response:** Sheet object + \`initialPieceId\` pointing to the first piece

**Side effects:** \`SHEET_CREATED\` and \`PIECE_CREATED\` audit log entries
    `,
  })
  @ApiCreatedResponse({
    type: CreateSheetResponseDto,
    description:
      'Sheet registered with initial AVAILABLE piece created in the same transaction',
  })
  @ApiUnauthorizedResponse({ type: MessageResponseDto })
  create(@Body() dto: CreateSheetDto, @CurrentUser() user: { id: number }) {
    return this.sheetsService.create(dto, user.id);
  }

  @Get()
  @ApiOperation({
    summary: 'List all sheets (paginated)',
    description: `
Returns all registered sheets, newest first.

**Who can call:** ADMIN and EMPLOYEE

**Query parameters:**
| Field | Type | Default | Description |
|-------|------|---------|-------------|
| \`page\` | number | 1 | Page number |
| \`limit\` | number | 20 | Items per page (max 100) |
| \`barcode\` | string | — | Partial barcode match (e.g. \`140505\`) |

**Response:**
\`\`\`json
{
  "data": [ { sheet objects } ],
  "meta": { "total": 42, "page": 1, "limit": 20, "totalPages": 3 }
}
\`\`\`
    `,
  })
  @ApiOkResponse({ type: PaginatedSheetsResponseDto })
  @ApiUnauthorizedResponse({ type: MessageResponseDto })
  findAll(@Query() query: ListSheetsQueryDto) {
    return this.sheetsService.findAll(query.page, query.limit, query.barcode);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get a sheet by ID',
    description: `
Returns a single sheet with its **original** dimensions.

**Who can call:** ADMIN and EMPLOYEE

**Path parameter:** \`id\` — numeric sheet ID

**Response:** Sheet object. Note: \`width\` and \`height\` always reflect the original size, even after pieces have been cut.
    `,
  })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ type: SheetResponseDto })
  @ApiNotFoundResponse({
    type: MessageResponseDto,
    description: 'Sheet not found',
  })
  @ApiUnauthorizedResponse({ type: MessageResponseDto })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.sheetsService.findOne(id);
  }

  @Get(':id/pieces')
  @ApiOperation({
    summary: 'List all pieces belonging to a sheet',
    description: `
Returns every SheetPiece (AVAILABLE and USED) linked to the original sheet.

**Who can call:** ADMIN and EMPLOYEE

**Path parameter:** \`id\` — numeric sheet ID

**Query parameters:** \`page\`, \`limit\` (pagination)

**Response:** Paginated list of pieces. Each piece retains \`sheetId\` pointing to this original sheet, and may have \`parentPieceId\` showing which piece it was cut from.
    `,
  })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ type: PaginatedPiecesResponseDto })
  @ApiNotFoundResponse({ type: MessageResponseDto })
  @ApiUnauthorizedResponse({ type: MessageResponseDto })
  findPieces(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: PaginationQueryDto,
  ) {
    return this.sheetsService.findPieces(id, query.page, query.limit);
  }

  @Get(':id/history')
  @ApiOperation({
    summary: 'Get audit history for a sheet',
    description: `
Returns all audit log entries related to this sheet (creation, withdrawals, piece changes).

**Who can call:** ADMIN and EMPLOYEE

**Path parameter:** \`id\` — numeric sheet ID

**Response:** Array of audit log entries, newest first. Each entry includes the acting user and optional metadata JSON.
    `,
  })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ type: [AuditLogResponseDto] })
  @ApiNotFoundResponse({ type: MessageResponseDto })
  @ApiUnauthorizedResponse({ type: MessageResponseDto })
  findHistory(@Param('id', ParseIntPipe) id: number) {
    return this.sheetsService.findHistory(id);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Delete a sheet and all related inventory records',
    description: `
Permanently deletes a sheet, its pieces, withdrawals, and related audit history entries.

**Who can call:** ADMIN only
    `,
  })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ type: MessageResponseDto })
  @ApiNotFoundResponse({ type: MessageResponseDto })
  @ApiForbiddenResponse({ type: MessageResponseDto })
  @ApiUnauthorizedResponse({ type: MessageResponseDto })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.sheetsService.remove(id);
  }
}
