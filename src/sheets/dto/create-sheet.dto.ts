import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
} from 'class-validator';

export class CreateSheetDto {
  @ApiProperty({
    example: 'STAINLESS',
    description: 'Steel type label (e.g. STAINLESS, GALVANIZED)',
  })
  @IsString()
  @IsNotEmpty()
  type: string;

  @ApiProperty({
    example: 2,
    description: 'Sheet thickness in millimeters. Must be greater than 0.',
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  thickness: number;

  @ApiProperty({
    example: 100,
    description:
      'Original width in centimeters. Stored permanently and never modified by cutting.',
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  width: number;

  @ApiProperty({
    example: 200,
    description:
      'Original height in centimeters. Stored permanently and never modified by cutting.',
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  height: number;

  @ApiPropertyOptional({
    example: '2025-01-15T00:00:00.000Z',
    description: 'Warehouse entry date. Defaults to current date/time if omitted.',
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  enteredAt?: Date;
}
