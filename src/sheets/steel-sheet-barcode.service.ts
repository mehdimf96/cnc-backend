import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { decimalToNumber } from '../common/utils';

export interface SteelSheetBarcodeInput {
  jalaliEntryDate: string;
  thickness: number;
  widthMm: number;
  heightMm: number;
}

@Injectable()
export class SteelSheetBarcodeService {
  generateSteelSheetBarcode(
    jalaliEntryDate: string,
    thickness: number,
    widthMm: number,
    heightMm: number,
    sequence: number,
  ): string {
    return [
      jalaliEntryDate,
      this.formatBarcodeNumber(thickness),
      this.formatBarcodeNumber(heightMm),
      this.formatBarcodeNumber(widthMm),
      this.formatSequence(sequence),
    ].join('-');
  }

  formatBarcodeNumber(value: number): string {
    const rounded = Math.round(value * 100) / 100;
    if (Number.isInteger(rounded)) {
      return String(rounded);
    }
    return String(parseFloat(rounded.toFixed(2)));
  }

  formatSequence(sequence: number): string {
    return sequence < 1000
      ? String(sequence).padStart(3, '0')
      : String(sequence);
  }

  parseSequenceFromBarcode(barcode: string): number | null {
    const lastDash = barcode.lastIndexOf('-');
    if (lastDash === -1) {
      return null;
    }

    const sequence = Number(barcode.slice(lastDash + 1));
    return Number.isInteger(sequence) && sequence > 0 ? sequence : null;
  }

  async resolveNextSequence(
    tx: Prisma.TransactionClient,
    input: SteelSheetBarcodeInput,
  ): Promise<number> {
    const existing = await tx.sheet.findMany({
      where: {
        jalaliEntryDate: input.jalaliEntryDate,
        thickness: input.thickness,
        width: input.widthMm,
        height: input.heightMm,
        barcode: { not: null },
      },
      select: { barcode: true },
    });

    let maxSequence = 0;
    for (const sheet of existing) {
      if (!sheet.barcode) {
        continue;
      }
      const sequence = this.parseSequenceFromBarcode(sheet.barcode);
      if (sequence !== null) {
        maxSequence = Math.max(maxSequence, sequence);
      }
    }

    return maxSequence + 1;
  }

  buildBarcodeInput(
    jalaliEntryDate: string,
    thickness: number | Prisma.Decimal,
    widthMm: number | Prisma.Decimal,
    heightMm: number | Prisma.Decimal,
  ): SteelSheetBarcodeInput {
    return {
      jalaliEntryDate,
      thickness: decimalToNumber(thickness),
      widthMm: decimalToNumber(widthMm),
      heightMm: decimalToNumber(heightMm),
    };
  }
}
