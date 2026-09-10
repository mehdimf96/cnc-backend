export function toOptionalNumber({ value }: { value: unknown }): unknown {
  if (value === '' || value === null || value === undefined) {
    return undefined;
  }

  const num = Number(value);
  return Number.isFinite(num) ? num : value;
}
