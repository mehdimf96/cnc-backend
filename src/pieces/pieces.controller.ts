import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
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
import {
  AuditLogResponseDto,
  MessageResponseDto,
  PaginatedPiecesResponseDto,
  PieceWithSheetResponseDto,
  WithdrawPieceResponseDto,
} from '../common/swagger/api-responses.dto';
import { SearchPiecesQueryDto } from './dto/search-pieces.dto';
import { WithdrawPieceDto } from './dto/withdraw-piece.dto';
import { PiecesService } from './pieces.service';

@ApiTags('pieces')
@ApiBearerAuth()
@Controller('pieces')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.EMPLOYEE)
export class PiecesController {
  constructor(private readonly piecesService: PiecesService) {}

  @Get('search')
  @ApiOperation({
    summary: 'Search available pieces by dimensions',
    description: `
Finds AVAILABLE pieces from sheets that still have inventory.

**Who can call:** ADMIN and EMPLOYEE

**Query parameters:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| \`thickness\` | number | * | Sheet thickness in mm |
| \`width\` | number | * | Required cut width in mm |
| \`height\` | number | * | Required cut height in mm |
| \`allowRotation\` | boolean | no | If true, also match rotated pieces (default: false) |
| \`sheetType\` | string | no | Filter by sheet type (ST37, ST52, CK45) |
| \`page\` | number | no | Page number (default: 1) |
| \`limit\` | number | no | Items per page (default: 20) |

\\* At least one of \`thickness\`, \`width\`, or \`height\` is required.

**Matching logic:**
- Both width and height: piece must fit the requested cut size
- Width only: piece width (or height if rotation allowed) must be >= width
- Height only: piece height (or width if rotation allowed) must be >= height
- Thickness only: all available pieces from matching sheets

Fully consumed sheets (no remaining inventory) are excluded.
    `,
  })
  @ApiOkResponse({ type: PaginatedPiecesResponseDto })
  @ApiBadRequestResponse({
    type: MessageResponseDto,
    description: 'Invalid query parameters',
  })
  @ApiUnauthorizedResponse({ type: MessageResponseDto })
  search(@Query() query: SearchPiecesQueryDto) {
    return this.piecesService.search(query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get a piece by ID',
    description: `
Returns a single SheetPiece with its parent sheet summary.

**Who can call:** ADMIN and EMPLOYEE

**Path parameter:** \`id\` — numeric piece ID

**Response:** Piece object including \`sheetId\`, \`parentPieceId\`, dimensions, status, UUID, and nested sheet info (type, thickness).
    `,
  })
  @ApiParam({ name: 'id', type: Number, example: 5 })
  @ApiOkResponse({ type: PieceWithSheetResponseDto })
  @ApiNotFoundResponse({
    type: MessageResponseDto,
    description: 'Piece not found',
  })
  @ApiUnauthorizedResponse({ type: MessageResponseDto })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.piecesService.findOne(id);
  }

  @Post(':id/withdraw')
  @ApiOperation({
    summary: 'Withdraw / cut a piece from inventory',
    description: `
Cuts a requested size from an AVAILABLE piece using corner-cut geometry.

**Who can call:** ADMIN and EMPLOYEE

**Path parameter:** \`id\` — numeric ID of the source piece to cut from

**Request body:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| \`width\` | number | yes | Requested cut width in mm |
| \`height\` | number | yes | Requested cut height in mm |
| \`customerName\` | string | yes | Customer name for this withdrawal |
| \`orderId\` | string | yes | Order ID associated with this withdrawal |
| \`allowRotation\` | boolean | no | Allow 90° rotation to fit (default: false) |

**What happens (single database transaction):**
1. Locks the piece row (\`FOR UPDATE\`) to prevent race conditions
2. Verifies piece exists and is AVAILABLE
3. Validates requested size fits (with optional rotation)
4. Marks source piece as USED
5. Creates remaining AVAILABLE pieces (corner-cut geometry)
6. Creates a Withdrawal record
7. Writes audit log entries

**Example:** 100×200 piece, withdraw 50×50 → remaining pieces: **100×150** and **50×50**

The cut is released with the guillotine orientation that leaves the largest single rectangle, so the biggest offcut stays usable.

**Response:**
\`\`\`json
{
  "withdrawal": { withdrawal record with requested/actual dimensions and rotated flag },
  "remainingPieces": [ new AVAILABLE pieces ]
}
\`\`\`

**Errors:**
- \`400\` — requested dimensions don't fit
- \`404\` — piece not found
- \`409\` — piece already USED or concurrent withdrawal won the lock
    `,
  })
  @ApiParam({ name: 'id', type: Number, example: 5 })
  @ApiCreatedResponse({
    type: WithdrawPieceResponseDto,
    description:
      'Cut successful — source piece marked USED, remaining pieces created',
  })
  @ApiBadRequestResponse({
    type: MessageResponseDto,
    description: 'Dimensions do not fit inside the piece',
  })
  @ApiNotFoundResponse({ type: MessageResponseDto })
  @ApiConflictResponse({
    type: MessageResponseDto,
    description: 'Piece is not AVAILABLE (already used or concurrent conflict)',
  })
  @ApiUnauthorizedResponse({ type: MessageResponseDto })
  withdraw(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: WithdrawPieceDto,
    @CurrentUser() user: { id: number },
  ) {
    return this.piecesService.withdraw(id, dto, user.id);
  }

  @Get(':id/history')
  @ApiOperation({
    summary: 'Get audit history for a piece',
    description: `
Returns all audit log entries related to this piece (creation, withdrawal, status changes).

**Who can call:** ADMIN and EMPLOYEE

**Path parameter:** \`id\` — numeric piece ID

**Response:** Array of audit log entries, newest first, with acting user info.
    `,
  })
  @ApiParam({ name: 'id', type: Number, example: 5 })
  @ApiOkResponse({ type: [AuditLogResponseDto] })
  @ApiNotFoundResponse({ type: MessageResponseDto })
  @ApiUnauthorizedResponse({ type: MessageResponseDto })
  findHistory(@Param('id', ParseIntPipe) id: number) {
    return this.piecesService.findHistory(id);
  }
}
