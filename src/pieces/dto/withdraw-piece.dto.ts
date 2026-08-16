import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsNumber, IsOptional, IsPositive } from 'class-validator';

export class WithdrawPieceDto {
  @ApiProperty({
    example: 50,
    description: 'Requested cut width in cm. Must fit inside the source piece.',
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  width: number;

  @ApiProperty({
    example: 50,
    description: 'Requested cut height in cm. Must fit inside the source piece.',
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  height: number;

  @ApiPropertyOptional({
    example: false,
    default: false,
    description:
      'Allow 90° rotation if the requested size does not fit in normal orientation but would fit when rotated',
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  allowRotation?: boolean = false;
}
