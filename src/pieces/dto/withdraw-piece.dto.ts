import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
} from 'class-validator';

export class WithdrawPieceDto {
  @ApiProperty({
    example: 500,
    description: 'Requested cut width in mm. Must fit inside the source piece.',
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  width: number;

  @ApiProperty({
    example: 500,
    description:
      'Requested cut height in mm. Must fit inside the source piece.',
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  height: number;

  @ApiProperty({
    example: 'Acme Corp',
    description: 'Customer name for this withdrawal',
  })
  @IsString()
  @IsNotEmpty()
  customerName: string;

  @ApiProperty({
    example: 'ORD-1042',
    description: 'Order ID associated with this withdrawal',
  })
  @IsString()
  @IsNotEmpty()
  orderId: string;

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
