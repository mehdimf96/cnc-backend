import { Body, Controller, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  LoginResponseDto,
  MessageResponseDto,
} from '../common/swagger/api-responses.dto';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @ApiOperation({
    summary: 'Login and receive a JWT access token',
    description: `
Authenticates a user and returns a JWT bearer token.

**Who can call:** Anyone (no authentication required)

**Request body:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| \`username\` | string | yes | Account username |
| \`password\` | string | yes | Account password |

**Response:**
| Field | Type | Description |
|-------|------|-------------|
| \`accessToken\` | string | JWT token — paste into Swagger **Authorize** or send as \`Authorization: Bearer <token>\` |
| \`user\` | object | Logged-in user profile (password is never returned) |

**Errors:**
- \`401\` — invalid credentials or inactive account
    `,
  })
  @ApiCreatedResponse({
    type: LoginResponseDto,
    description:
      'Login successful — use accessToken for all protected endpoints',
  })
  @ApiUnauthorizedResponse({
    type: MessageResponseDto,
    description: 'Invalid username/password or account is INACTIVE',
  })
  @ApiBadRequestResponse({
    type: MessageResponseDto,
    description: 'Validation failed (missing username or password)',
  })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }
}
