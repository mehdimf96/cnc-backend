import { SteelSheetBarcodeService } from './steel-sheet-barcode.service';

describe('SteelSheetBarcodeService', () => {
  let service: SteelSheetBarcodeService;

  beforeEach(() => {
    service = new SteelSheetBarcodeService();
  });

  describe('generateSteelSheetBarcode', () => {
    const jalaliDate = '14050525';

    it('generates first sheet barcode', () => {
      expect(
        service.generateSteelSheetBarcode(jalaliDate, 2, 1000, 2000, 1),
      ).toBe('14050525-2-2000-1000-001');
    });

    it('generates second identical sheet barcode', () => {
      expect(
        service.generateSteelSheetBarcode(jalaliDate, 2, 1000, 2000, 2),
      ).toBe('14050525-2-2000-1000-002');
    });

    it('generates third identical sheet barcode', () => {
      expect(
        service.generateSteelSheetBarcode(jalaliDate, 2, 1000, 2000, 3),
      ).toBe('14050525-2-2000-1000-003');
    });

    it('generates barcode for different thickness', () => {
      expect(
        service.generateSteelSheetBarcode(jalaliDate, 3, 1000, 2000, 1),
      ).toBe('14050525-3-2000-1000-001');
    });

    it('generates barcode for different length (height)', () => {
      expect(
        service.generateSteelSheetBarcode(jalaliDate, 2, 1000, 2500, 1),
      ).toBe('14050525-2-2500-1000-001');
    });

    it('generates barcode for different width', () => {
      expect(
        service.generateSteelSheetBarcode(jalaliDate, 2, 1200, 2000, 1),
      ).toBe('14050525-2-2000-1200-001');
    });

    it('generates barcode for different Persian date', () => {
      expect(
        service.generateSteelSheetBarcode('14050526', 2, 1000, 2000, 1),
      ).toBe('14050526-2-2000-1000-001');
    });

    it('does not truncate sequence after 999', () => {
      expect(
        service.generateSteelSheetBarcode(jalaliDate, 2, 1000, 2000, 1000),
      ).toBe('14050525-2-2000-1000-1000');
    });
  });

  describe('parseSequenceFromBarcode', () => {
    it('parses sequence from generated barcode', () => {
      expect(service.parseSequenceFromBarcode('14050525-2-2000-1000-003')).toBe(
        3,
      );
    });
  });

  describe('formatSequence', () => {
    it('pads sequences below 1000 to three digits', () => {
      expect(service.formatSequence(1)).toBe('001');
      expect(service.formatSequence(10)).toBe('010');
      expect(service.formatSequence(999)).toBe('999');
    });
  });
});
