export const STEEL_TYPES = ['ST37', 'ST52', 'CK45'] as const;

export type SteelType = (typeof STEEL_TYPES)[number];
