import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UserRole } from '../../generated/prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import {
  MessageResponseDto,
  PaginatedHistoryResponseDto,
} from '../common/swagger/api-responses.dto';
import { paginate, paginatedResponse } from '../common/utils';
import { HistoryQueryDto } from './dto/history-query.dto';
import { HistoryService } from './history.service';

@ApiTags('history')
@ApiBearerAuth()
@Controller('history')
@UseGuards(JwtAuthGuard, RolesGuard)
export class HistoryController {
  constructor(private readonly historyService: HistoryService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.EMPLOYEE)
  @ApiOperation({
    summary: 'List global audit history (paginated)',
    description: `
Returns system-wide audit log entries across all sheets, pieces, users, and withdrawals.

**Who can call:** ADMIN and EMPLOYEE

**Query parameters:**
| Field | Type | Default | Description |
|-------|------|---------|-------------|
| \`page\` | number | 1 | Page number |
| \`limit\` | number | 20 | Items per page (max 100) |

**Response:**
\`\`\`json
{
  "data": [
    {
      "id": 1,
      "action": "SHEET_CREATED",
      "userId": 1,
      "sheetId": 1,
      "metadata": { ... },
      "createdAt": "...",
      "user": { "id": 1, "name": "Admin", "username": "admin" }
    }
  ],
  "meta": { "total": 100, "page": 1, "limit": 20, "totalPages": 5 }
}
\`\`\`

**Possible action values:** SHEET_CREATED, PIECE_CREATED, WITHDRAWAL_CREATED, PIECE_MARKED_USED, USER_CREATED, USER_ACTIVATED, USER_DEACTIVATED
    `,
  })
  @ApiOkResponse({ type: PaginatedHistoryResponseDto })
  @ApiUnauthorizedResponse({ type: MessageResponseDto })
  async findAll(@Query() query: HistoryQueryDto) {
    const { page, limit } = paginate(query.page, query.limit);
    const { data, total, summary } = await this.historyService.findAll(
      page,
      limit,
      query.fromDate,
      query.toDate,
    );
    return {
      ...paginatedResponse(data, total, page, limit),
      summary,
    };
  }
}
