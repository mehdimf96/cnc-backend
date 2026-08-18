import { Module } from '@nestjs/common';
import { HistoryModule } from '../history/history.module';
import { SheetsController } from './sheets.controller';
import { SheetsService } from './sheets.service';
import { SteelSheetBarcodeService } from './steel-sheet-barcode.service';

@Module({
  imports: [HistoryModule],
  controllers: [SheetsController],
  providers: [SheetsService, SteelSheetBarcodeService],
  exports: [SheetsService],
})
export class SheetsModule {}
