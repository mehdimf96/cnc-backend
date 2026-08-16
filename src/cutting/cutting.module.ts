import { Module } from '@nestjs/common';
import { CuttingGeometryService } from './cutting-geometry.service';

@Module({
  providers: [CuttingGeometryService],
  exports: [CuttingGeometryService],
})
export class CuttingModule {}
