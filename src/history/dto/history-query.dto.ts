import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { IsJalaliDateString } from '../../common/validators/is-jalali-date-string.validator';

export class HistoryQueryDto {
  @ApiPropertyOptional({
    example: 1,
    default: 1,
    minimum: 1,
    description: 'Page number (1-based)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    example: 20,
    default: 20,
    minimum: 1,
    maximum: 100,
    description: 'Number of items per page (max 100)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({
    example: '1403/01/01',
    description: 'Filter from Jalali date (YYYY/MM/DD, inclusive)',
  })
  @IsOptional()
  @IsString()
  @IsJalaliDateString()
  fromDate?: string;

  @ApiPropertyOptional({
    example: '1403/12/29',
    description: 'Filter until Jalali date (YYYY/MM/DD, inclusive)',
  })
  @IsOptional()
  @IsString()
  @IsJalaliDateString()
  toDate?: string;
}
