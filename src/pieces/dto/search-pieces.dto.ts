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

export class SearchPiecesQueryDto {
  @ApiProperty({
    example: 2,
    description:
      'Required sheet thickness in mm — only pieces from matching sheets are returned',
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  thickness: number;

  @ApiProperty({
    example: 500,
    description: 'Required cut width in mm — piece must be at least this wide',
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  width: number;

  @ApiProperty({
    example: 500,
    description: 'Required cut height in mm — piece must be at least this tall',
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  height: number;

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
    example: 'STAINLESS',
    description:
      'Optional filter — only search pieces from sheets of this type',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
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
