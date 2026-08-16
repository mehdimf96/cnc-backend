import { CuttingGeometryService } from './cutting-geometry.service';

describe('CuttingGeometryService', () => {
  let service: CuttingGeometryService;

  beforeEach(() => {
    service = new CuttingGeometryService();
  });

  describe('calculateRemainingPieces', () => {
    it('100x200 cut 50x50 produces 50x200 and 50x150', () => {
      const remaining = service.calculateRemainingPieces(
        { width: 100, height: 200 },
        { width: 50, height: 50 },
      );

      expect(remaining).toEqual(
        expect.arrayContaining([
          { width: 50, height: 200 },
          { width: 50, height: 150 },
        ]),
      );
      expect(remaining).toHaveLength(2);
    });

    it('50x150 cut 20x30 produces 30x150 and 20x120', () => {
      const remaining = service.calculateRemainingPieces(
        { width: 50, height: 150 },
        { width: 20, height: 30 },
      );

      expect(remaining).toEqual(
        expect.arrayContaining([
          { width: 30, height: 150 },
          { width: 20, height: 120 },
        ]),
      );
      expect(remaining).toHaveLength(2);
    });

    it('returns empty array when cut equals piece size', () => {
      const remaining = service.calculateRemainingPieces(
        { width: 50, height: 50 },
        { width: 50, height: 50 },
      );
      expect(remaining).toHaveLength(0);
    });
  });

  describe('fitsInside', () => {
    it('accepts normal orientation', () => {
      const result = service.fitsInside(
        { width: 100, height: 200 },
        { width: 50, height: 50 },
      );

      expect(result.fits).toBe(true);
      expect(result.rotated).toBe(false);
      expect(result.actualWidth).toBe(50);
      expect(result.actualHeight).toBe(50);
    });

    it('rejects when dimensions exceed piece without rotation', () => {
      const result = service.fitsInside(
        { width: 30, height: 20 },
        { width: 20, height: 30 },
        false,
      );

      expect(result.fits).toBe(false);
    });

    it('accepts rotated fit when allowRotation is true', () => {
      const result = service.fitsInside(
        { width: 30, height: 20 },
        { width: 20, height: 30 },
        true,
      );

      expect(result.fits).toBe(true);
      expect(result.rotated).toBe(true);
      expect(result.actualWidth).toBe(30);
      expect(result.actualHeight).toBe(20);
    });

    it('rejects withdrawal larger than piece', () => {
      const result = service.fitsInside(
        { width: 50, height: 50 },
        { width: 60, height: 40 },
      );

      expect(result.fits).toBe(false);
    });
  });
});
