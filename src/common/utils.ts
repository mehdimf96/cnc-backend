import { jalaliDateKeyToString } from './jalali-date';

export function paginate(page = 1, limit = 20) {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(100, Math.max(1, limit));
  return {
    skip: (safePage - 1) * safeLimit,
    take: safeLimit,
    page: safePage,
    limit: safeLimit,
  };
}

export function paginatedResponse<T>(
  data: T[],
  total: number,
  page: number,
  limit: number,
) {
  return {
    data,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export function decimalToNumber(
  value: { toNumber(): number } | number,
): number {
  if (typeof value === 'number') {
    return value;
  }
  return value.toNumber();
}

export function serializePiece<T extends Record<string, unknown>>(piece: T) {
  return {
    ...piece,
    width: decimalToNumber(piece.width as { toNumber(): number }),
    height: decimalToNumber(piece.height as { toNumber(): number }),
  };
}

export function serializeSheet<T extends Record<string, unknown>>(sheet: T) {
  const { jalaliEntryDate, enteredAt: storedEnteredAt, ...rest } = sheet;
  const enteredAt =
    typeof jalaliEntryDate === 'string'
      ? jalaliDateKeyToString(jalaliEntryDate)
      : storedEnteredAt;

  return {
    ...rest,
    thickness: decimalToNumber(rest.thickness as { toNumber(): number }),
    width: decimalToNumber(rest.width as { toNumber(): number }),
    height: decimalToNumber(rest.height as { toNumber(): number }),
    enteredAt,
  };
}

export function serializeWithdrawal<T extends Record<string, unknown>>(
  withdrawal: T,
) {
  return {
    ...withdrawal,
    requestedWidth: decimalToNumber(
      withdrawal.requestedWidth as { toNumber(): number },
    ),
    requestedHeight: decimalToNumber(
      withdrawal.requestedHeight as { toNumber(): number },
    ),
    actualWidth: decimalToNumber(
      withdrawal.actualWidth as { toNumber(): number },
    ),
    actualHeight: decimalToNumber(
      withdrawal.actualHeight as { toNumber(): number },
    ),
  };
}

type AuditLogWithRelations = {
  withdrawal?: {
    customerName: string;
    orderId: string;
  } | null;
  [key: string]: unknown;
};

export function serializeAuditLog<T extends AuditLogWithRelations>(log: T) {
  const { withdrawal, ...rest } = log;
  return {
    ...rest,
    customerName: withdrawal?.customerName,
    orderId: withdrawal?.orderId,
  };
}
