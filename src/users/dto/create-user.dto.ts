import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsString, MinLength } from 'class-validator';
import { UserRole } from '../../../generated/prisma/client';

export class CreateUserDto {
  @ApiProperty({ example: 'Jane Doe', description: 'Full display name' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    example: 'jane',
    description: 'Unique login username (must not already exist)',
  })
  @IsString()
  @IsNotEmpty()
  username: string;

  @ApiProperty({
    example: 'Password1!',
    minLength: 6,
    description:
      'Plain-text password — stored hashed with bcrypt (min 6 characters)',
  })
  @IsString()
  @MinLength(6)
  password: string;

  @ApiProperty({
    enum: UserRole,
    example: UserRole.EMPLOYEE,
    description: 'ADMIN = full access. EMPLOYEE = inventory operations only.',
  })
  @IsEnum(UserRole)
  role: UserRole;
}
