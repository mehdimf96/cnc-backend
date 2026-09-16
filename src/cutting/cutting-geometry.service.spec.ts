import { CuttingGeometryService } from './cutting-geometry.service';

describe('CuttingGeometryService', () => {
  let service: CuttingGeometryService;

  beforeEach(() => {
    service = new CuttingGeometryService();
  });

  describe('calculateRemainingPieces', () => {
    it('100x200 cut 50x50 produces 100x150 and 50x50', () => {
      const remaining = service.calculateRemainingPieces(
        { width: 100, height: 200 },
        { width: 50, height: 50 },
      );

      expect(remaining).toEqual(
        expect.arrayContaining([
          { width: 100, height: 150 },
          { width: 50, height: 50 },
        ]),
      );
      expect(remaining).toHaveLength(2);
    });

    it('50x150 cut 20x30 produces 50x120 and 30x30', () => {
      const remaining = service.calculateRemainingPieces(
        { width: 50, height: 150 },
        { width: 20, height: 30 },
      );

      expect(remaining).toEqual(
        expect.arrayContaining([
          { width: 50, height: 120 },
          { width: 30, height: 30 },
        ]),
      );
      expect(remaining).toHaveLength(2);
    });

    it('200x100 cut 50x50 keeps the widest leftover by splitting along the width', () => {
      const remaining = service.calculateRemainingPieces(
        { width: 200, height: 100 },
        { width: 50, height: 50 },
      );

      expect(remaining).toEqual(
        expect.arrayContaining([
          { width: 150, height: 100 },
          { width: 50, height: 50 },
        ]),
      );
      expect(remaining).toHaveLength(2);
    });

    it('1000x6000 cut 500x500 leaves a 1000x5500 piece', () => {
      const remaining = service.calculateRemainingPieces(
        { width: 1000, height: 6000 },
        { width: 500, height: 500 },
      );

      expect(remaining).toEqual(
        expect.arrayContaining([
          { width: 1000, height: 5500 },
          { width: 500, height: 500 },
        ]),
      );
      expect(remaining).toHaveLength(2);
    });

    it('avoids thin slivers when both splits leave the same largest piece', () => {
      const remaining = service.calculateRemainingPieces(
        { width: 1000, height: 1500 },
        { width: 200, height: 300 },
      );

      expect(remaining).toEqual(
        expect.arrayContaining([
          { width: 1000, height: 1200 },
          { width: 800, height: 300 },
        ]),
      );
      expect(remaining).toHaveLength(2);
    });

    it('keeps a single strip when the cut spans the full width', () => {
      const remaining = service.calculateRemainingPieces(
        { width: 100, height: 200 },
        { width: 100, height: 50 },
      );

      expect(remaining).toEqual([{ width: 100, height: 150 }]);
    });

    it('keeps a single strip when the cut spans the full height', () => {
      const remaining = service.calculateRemainingPieces(
        { width: 100, height: 200 },
        { width: 40, height: 200 },
      );

      expect(remaining).toEqual([{ width: 60, height: 200 }]);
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
