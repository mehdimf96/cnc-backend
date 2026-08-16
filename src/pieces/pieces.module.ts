import { Module } from '@nestjs/common';
import { CuttingModule } from '../cutting/cutting.module';
import { HistoryModule } from '../history/history.module';
import { PiecesController } from './pieces.controller';
import { PiecesService } from './pieces.service';

@Module({
  imports: [CuttingModule, HistoryModule],
  controllers: [PiecesController],
  providers: [PiecesService],
  exports: [PiecesService],
})
export class PiecesModule {}
