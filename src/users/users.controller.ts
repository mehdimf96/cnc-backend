import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UserRole, UserStatus } from '../../generated/prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import {
  MessageResponseDto,
  UserResponseDto,
} from '../common/swagger/api-responses.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto, UpdateUserStatusDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a new user',
    description: `
Creates a new ADMIN or EMPLOYEE account.

**Who can call:** ADMIN only

**Request body:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| \`name\` | string | yes | Display name |
| \`username\` | string | yes | Unique login name |
| \`password\` | string | yes | Min 6 chars — stored as bcrypt hash |
| \`role\` | enum | yes | \`ADMIN\` or \`EMPLOYEE\` |

**Response:** Created user object (password hash is never returned)

**Side effect:** Writes a \`USER_CREATED\` audit log entry
    `,
  })
  @ApiCreatedResponse({ type: UserResponseDto })
  @ApiConflictResponse({
    type: MessageResponseDto,
    description: 'Username already exists',
  })
  @ApiForbiddenResponse({
    type: MessageResponseDto,
    description: 'EMPLOYEE cannot access this endpoint',
  })
  @ApiUnauthorizedResponse({ type: MessageResponseDto })
  create(@Body() dto: CreateUserDto, @CurrentUser() user: { id: number }) {
    return this.usersService.create(dto, user.id);
  }

  @Get()
  @ApiOperation({
    summary: 'List users',
    description: `
Returns users in the system, optionally filtered by status.

**Who can call:** ADMIN only

**Query parameter:** \`status\` — optional \`ACTIVE\` or \`INACTIVE\` filter

**Response:** Array of user objects (no passwords)
    `,
  })
  @ApiOkResponse({ type: [UserResponseDto] })
  @ApiForbiddenResponse({ type: MessageResponseDto })
  @ApiUnauthorizedResponse({ type: MessageResponseDto })
  findAll(@Query('status') status?: UserStatus) {
    return this.usersService.findAll(status);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get user by ID',
    description: `
Returns a single user by database ID.

**Who can call:** ADMIN only

**Path parameter:** \`id\` — numeric user ID

**Response:** User object (no password)
    `,
  })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiNotFoundResponse({
    type: MessageResponseDto,
    description: 'User not found',
  })
  @ApiForbiddenResponse({ type: MessageResponseDto })
  @ApiUnauthorizedResponse({ type: MessageResponseDto })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Update user profile',
    description: `
Updates one or more fields on an existing user. All body fields are optional.

**Who can call:** ADMIN only

**Request body (all optional):**
| Field | Type | Description |
|-------|------|-------------|
| \`name\` | string | New display name |
| \`username\` | string | New unique username |
| \`password\` | string | New password (min 6 chars, bcrypt-hashed) |
| \`role\` | enum | \`ADMIN\` or \`EMPLOYEE\` |

**Response:** Updated user object
    `,
  })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiNotFoundResponse({ type: MessageResponseDto })
  @ApiConflictResponse({
    type: MessageResponseDto,
    description: 'Username already taken',
  })
  @ApiForbiddenResponse({ type: MessageResponseDto })
  @ApiUnauthorizedResponse({ type: MessageResponseDto })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateUserDto) {
    return this.usersService.update(id, dto);
  }

  @Patch(':id/status')
  @ApiOperation({
    summary: 'Activate or deactivate a user',
    description: `
Changes a user's account status.

**Who can call:** ADMIN only

**Request body:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| \`status\` | enum | yes | \`ACTIVE\` (can log in) or \`INACTIVE\` (login blocked) |

**Response:** Updated user object with new status

**Side effect:** Writes \`USER_ACTIVATED\` or \`USER_DEACTIVATED\` audit log
    `,
  })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiNotFoundResponse({ type: MessageResponseDto })
  @ApiForbiddenResponse({ type: MessageResponseDto })
  @ApiUnauthorizedResponse({ type: MessageResponseDto })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserStatusDto,
    @CurrentUser() user: { id: number },
  ) {
    return this.usersService.updateStatus(id, dto, user.id);
  }
}
