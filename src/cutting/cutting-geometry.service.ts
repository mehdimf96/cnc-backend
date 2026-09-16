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
   *
   * The corner can be released with two guillotine orientations that leave the
   * same total area but split it differently, so we keep the one whose biggest
   * leftover rectangle is largest.
   */
  calculateRemainingPieces(piece: Dimensions, cut: Dimensions): Dimensions[] {
    const alongWidth = this.splitAlongWidth(piece, cut);
    const alongHeight = this.splitAlongHeight(piece, cut);

    return this.compareSplits(alongHeight, alongWidth) > 0
      ? alongHeight
      : alongWidth;
  }

  /** Full-height strip beside the cut, plus the offcut below the cut. */
  private splitAlongWidth(piece: Dimensions, cut: Dimensions): Dimensions[] {
    const remaining: Dimensions[] = [];

    const sideStripWidth = piece.width - cut.width;
    if (sideStripWidth > 0) {
      remaining.push({ width: sideStripWidth, height: piece.height });
    }

    const bottomStripHeight = piece.height - cut.height;
    if (bottomStripHeight > 0 && cut.width > 0) {
      remaining.push({ width: cut.width, height: bottomStripHeight });
    }

    return remaining;
  }

  /** Full-width strip below the cut, plus the offcut beside the cut. */
  private splitAlongHeight(piece: Dimensions, cut: Dimensions): Dimensions[] {
    const remaining: Dimensions[] = [];

    const bottomStripHeight = piece.height - cut.height;
    if (bottomStripHeight > 0) {
      remaining.push({ width: piece.width, height: bottomStripHeight });
    }

    const sideStripWidth = piece.width - cut.width;
    if (sideStripWidth > 0 && cut.height > 0) {
      remaining.push({ width: sideStripWidth, height: cut.height });
    }

    return remaining;
  }

  /**
   * Positive when the first split is preferable: the bigger single leftover
   * wins, and equally sized leftovers are decided by the wider offcut so we
   * do not keep thin slivers.
   */
  private compareSplits(first: Dimensions[], second: Dimensions[]): number {
    return (
      this.largestArea(first) - this.largestArea(second) ||
      this.smallestEdge(first) - this.smallestEdge(second)
    );
  }

  private largestArea(pieces: Dimensions[]): number {
    return pieces.reduce(
      (max, piece) => Math.max(max, piece.width * piece.height),
      0,
    );
  }

  private smallestEdge(pieces: Dimensions[]): number {
    return pieces.reduce(
      (min, piece) => Math.min(min, piece.width, piece.height),
      Number.POSITIVE_INFINITY,
    );
  }
}
