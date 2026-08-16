export interface Dimensions {
  width: number;
  height: number;
}

export interface CutResult {
  fits: boolean;
  rotated: boolean;
  actualWidth: number;
  actualHeight: number;
  remainingPieces: Dimensions[];
}

export class CuttingGeometryService {
  /**
   * Validates whether requested dimensions fit inside a piece,
   * optionally allowing 90° rotation.
   */
  fitsInside(
    piece: Dimensions,
    requested: Dimensions,
    allowRotation = false,
  ): CutResult {
    const normalFits =
      requested.width <= piece.width && requested.height <= piece.height;

    const rotatedFits =
      allowRotation &&
      requested.width <= piece.height &&
      requested.height <= piece.width;

    if (!normalFits && !rotatedFits) {
      return {
        fits: false,
        rotated: false,
        actualWidth: 0,
        actualHeight: 0,
        remainingPieces: [],
      };
    }

    const rotated = !normalFits && rotatedFits;
    const actualWidth = rotated ? requested.height : requested.width;
    const actualHeight = rotated ? requested.width : requested.height;

    return {
      fits: true,
      rotated,
      actualWidth,
      actualHeight,
      remainingPieces: this.calculateRemainingPieces(piece, {
        width: actualWidth,
        height: actualHeight,
      }),
    };
  }

  /**
   * Corner-cut geometry: removes actualWidth × actualHeight from the top-left
   * corner, producing up to two remaining rectangular pieces.
   */
  calculateRemainingPieces(piece: Dimensions, cut: Dimensions): Dimensions[] {
    const remaining: Dimensions[] = [];

    const horizontalStripWidth = piece.width - cut.width;
    if (horizontalStripWidth > 0) {
      remaining.push({ width: horizontalStripWidth, height: piece.height });
    }

    const verticalStripHeight = piece.height - cut.height;
    if (verticalStripHeight > 0 && cut.width > 0) {
      remaining.push({ width: cut.width, height: verticalStripHeight });
    }

    return remaining;
  }
}
