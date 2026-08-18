import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
} from 'class-validator';
import { IsJalaliDateString } from '../../common/validators/is-jalali-date-string.validator';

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
    example: 1000,
    description:
      'Original width in millimeters. Stored permanently and never modified by cutting.',
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  width: number;

  @ApiProperty({
    example: 2000,
    description:
      'Original height (length) in millimeters. Stored permanently and never modified by cutting.',
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  height: number;

  @ApiPropertyOptional({
    example: '1405/05/25',
    description:
      'Warehouse entry date in Jalali/Persian calendar (YYYY/MM/DD). Defaults to today if omitted.',
  })
  @IsOptional()
  @IsString()
  @IsJalaliDateString()
  enteredAt?: string;
}
