import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    example: 'admin',
    description: 'Account username',
  })
  @IsString()
  @IsNotEmpty()
  username: string;

  @ApiProperty({
    example: 'Admin123!',
    description:
      'Account password (plain text — only sent over HTTPS in production)',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  password: string;
}
