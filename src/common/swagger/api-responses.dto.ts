import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PaginationMetaDto {
  @ApiProperty({ example: 42 })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 20 })
  limit: number;

  @ApiProperty({ example: 3 })
  totalPages: number;
}

export class UserResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Jane Doe' })
  name: string;

  @ApiProperty({ example: 'jane' })
  username: string;

  @ApiProperty({ example: 'EMPLOYEE', enum: ['ADMIN', 'EMPLOYEE'] })
  role: string;

  @ApiProperty({ example: 'ACTIVE', enum: ['ACTIVE', 'INACTIVE'] })
  status: string;

  @ApiProperty({ example: '2025-01-15T10:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2025-01-15T10:00:00.000Z' })
  updatedAt: Date;
}

export class LoginResponseDto {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description:
      'JWT bearer token — use in Authorization header for protected endpoints',
  })
  accessToken: string;

  @ApiProperty({ type: UserResponseDto })
  user: UserResponseDto;
}

export class SheetResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    description: 'Internal UUID (separate from the human-readable barcode)',
  })
  uuid: string;

  @ApiPropertyOptional({
    example: '14050525-2-2000-1000-001',
    description:
      'Auto-generated barcode string for physical label scanning (Jalali date + dimensions + sequence)',
  })
  barcode?: string | null;

  @ApiProperty({ example: 'ST37' })
  type: string;

  @ApiProperty({ example: 2, description: 'Thickness in mm' })
  thickness: number;

  @ApiProperty({
    example: 1000,
    description: 'Original width in mm — never changes after creation',
  })
  width: number;

  @ApiProperty({
    example: 2000,
    description:
      'Original height (length) in mm — never changes after creation',
  })
  height: number;

  @ApiProperty({
    example: '1405/05/25',
    description: 'Warehouse entry date (Jalali/Persian calendar)',
  })
  enteredAt: string | Date;

  @ApiProperty({ example: 'ACTIVE', enum: ['ACTIVE', 'INACTIVE'] })
  status: string;

  @ApiProperty({ example: '2025-01-15T10:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2025-01-15T10:00:00.000Z' })
  updatedAt: Date;
}

export class CreateSheetResponseDto extends SheetResponseDto {
  @ApiProperty({
    example: 5,
    description:
      'ID of the automatically created initial AVAILABLE piece (full sheet size)',
  })
  initialPieceId: number;
}

export class PaginatedSheetsResponseDto {
  @ApiProperty({ type: [SheetResponseDto] })
  data: SheetResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}

export class SheetSummaryDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' })
  uuid: string;

  @ApiProperty({ example: 'ST37' })
  type: string;

  @ApiProperty({ example: 2 })
  thickness: number;
}

export class PieceResponseDto {
  @ApiProperty({ example: 5 })
  id: number;

  @ApiProperty({ example: 'b2c3d4e5-f6a7-8901-bcde-f12345678901' })
  uuid: string;

  @ApiProperty({
    example: 1,
    description: 'Always points to the original Sheet',
  })
  sheetId: number;

  @ApiPropertyOptional({
    example: 3,
    description:
      'ID of the piece this was cut from (null for the initial piece)',
  })
  parentPieceId?: number | null;

  @ApiProperty({ example: 100 })
  width: number;

  @ApiProperty({ example: 200 })
  height: number;

  @ApiProperty({ example: 'AVAILABLE', enum: ['AVAILABLE', 'USED'] })
  status: string;

  @ApiProperty({ example: '2025-01-15T10:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2025-01-15T10:00:00.000Z' })
  updatedAt: Date;
}

export class PieceWithSheetResponseDto extends PieceResponseDto {
  @ApiProperty({ type: SheetSummaryDto })
  sheet: SheetSummaryDto;
}

export class SearchPieceResultDto extends PieceResponseDto {
  @ApiProperty({ type: SheetSummaryDto })
  sheet: SheetSummaryDto;
}

export class PaginatedPiecesResponseDto {
  @ApiProperty({ type: [SearchPieceResultDto] })
  data: SearchPieceResultDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}

export class WithdrawalResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'c3d4e5f6-a7b8-9012-cdef-123456789012' })
  uuid: string;

  @ApiProperty({ example: 1 })
  sheetId: number;

  @ApiProperty({ example: 5, description: 'The piece that was cut from' })
  sourcePieceId: number;

  @ApiProperty({ example: 50, description: 'Width requested by the user' })
  requestedWidth: number;

  @ApiProperty({ example: 50, description: 'Height requested by the user' })
  requestedHeight: number;

  @ApiProperty({
    example: 50,
    description: 'Actual cut width (may differ when rotated)',
  })
  actualWidth: number;

  @ApiProperty({
    example: 50,
    description: 'Actual cut height (may differ when rotated)',
  })
  actualHeight: number;

  @ApiProperty({
    example: false,
    description: 'Whether the piece was rotated to fit the request',
  })
  rotated: boolean;

  @ApiProperty({ example: 'Acme Corp' })
  customerName: string;

  @ApiProperty({ example: 'ORD-1042' })
  orderId: string;

  @ApiProperty({ example: 2 })
  userId: number;

  @ApiProperty({ example: '2025-01-15T10:30:00.000Z' })
  createdAt: Date;
}

export class WithdrawPieceResponseDto {
  @ApiProperty({ type: WithdrawalResponseDto })
  withdrawal: WithdrawalResponseDto;

  @ApiProperty({
    type: [PieceResponseDto],
    description:
      'New AVAILABLE pieces created from the remaining material after the cut',
  })
  remainingPieces: PieceResponseDto[];
}

export class AuditUserDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Alice' })
  name: string;

  @ApiProperty({ example: 'alice' })
  username: string;
}

export class AuditLogResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({
    example: 'SHEET_CREATED',
    enum: [
      'SHEET_CREATED',
      'PIECE_CREATED',
      'WITHDRAWAL_CREATED',
      'PIECE_MARKED_USED',
      'USER_CREATED',
      'USER_ACTIVATED',
      'USER_DEACTIVATED',
    ],
  })
  action: string;

  @ApiPropertyOptional({ example: 1 })
  userId?: number;

  @ApiPropertyOptional({ example: 1 })
  sheetId?: number;

  @ApiPropertyOptional({ example: 5 })
  pieceId?: number;

  @ApiPropertyOptional({ example: 1 })
  withdrawalId?: number;

  @ApiPropertyOptional({
    example: 'Acme Corp',
    description: 'Present on withdrawal-related history entries',
  })
  customerName?: string;

  @ApiPropertyOptional({
    example: 'ORD-1042',
    description: 'Present on withdrawal-related history entries',
  })
  orderId?: string;

  @ApiPropertyOptional({ example: { width: 100, height: 200 } })
  metadata?: Record<string, unknown>;

  @ApiProperty({ example: '2025-01-15T10:00:00.000Z' })
  createdAt: Date;

  @ApiPropertyOptional({ type: AuditUserDto })
  user?: AuditUserDto;

  @ApiPropertyOptional({
    example: 125.75,
    description:
      'Calculated steel weight in kg for sheet entries and withdrawals',
  })
  weightKg?: number | null;
}

export class PaginatedHistoryResponseDto {
  @ApiProperty({ type: [AuditLogResponseDto] })
  data: AuditLogResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;

  @ApiProperty({
    example: {
      enteredWeightKg: 1250.5,
      usedWeightKg: 420.25,
      availableWeightKg: 830.25,
    },
  })
  summary: {
    enteredWeightKg: number;
    usedWeightKg: number;
    availableWeightKg: number;
  };
}

export class MessageResponseDto {
  @ApiProperty({ example: 'Unauthorized' })
  message: string;

  @ApiProperty({ example: 401 })
  statusCode: number;
}
