import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination.dto';

export class ListSheetsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    example: '140505',
    description:
      'Partial barcode match — returns sheets whose barcode contains this string',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  barcode?: string;
}
