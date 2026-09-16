import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
} from 'class-validator';
import { STEEL_TYPES } from '../../common/steel-types';
import { toOptionalNumber } from '../../common/validators/to-optional-number.transform';

export class SearchPiecesQueryDto {
  @ApiPropertyOptional({
    example: 2,
    description:
      'Sheet thickness in mm — at least one of thickness, width, or height is required',
  })
  @IsOptional()
  @Transform(toOptionalNumber)
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  thickness?: number;

  @ApiPropertyOptional({
    example: 500,
    description: 'Required cut width in mm — piece must be at least this wide',
  })
  @IsOptional()
  @Transform(toOptionalNumber)
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  width?: number;

  @ApiPropertyOptional({
    example: 500,
    description: 'Required cut height in mm — piece must be at least this tall',
  })
  @IsOptional()
  @Transform(toOptionalNumber)
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  height?: number;

  @ApiPropertyOptional({
    example: false,
    default: false,
    description:
      'If true, also matches pieces where rotating 90° would fit the requested size (e.g. 30×20 piece fits 20×30 request)',
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  allowRotation?: boolean = false;

  @ApiPropertyOptional({
    example: 'ST37',
    description:
      'Optional filter — only search pieces from sheets of this type',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @IsIn(STEEL_TYPES)
  sheetType?: string;

  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  page?: number = 1;

  @ApiPropertyOptional({ example: 20, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  limit?: number = 20;
}
