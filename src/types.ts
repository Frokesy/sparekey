export type Meta = {
  schemaVersion: 1;
  wrappedDek: string;
  wrapIv: string;
  kdfSalt: string;
  kdfAlgorithm: string;
  kdfIterations: number;
  recoveryKeySlot?: string;
  updatedAt: number;
};
export type BlobEntry = {
  schemaVersion: 1;
  clientId: string;
  ciphertext: string;
  iv: string;
  version: number;
  updatedAt: number;
  deletedAt?: number;
};
export type Code = { value: string; usedAt?: number; archived?: boolean };
export type Data = {
  serviceName: string;
  accountLabel: string;
  url: string;
  tags: string;
  notes: string;
  codes: Code[];
  rotated: number;
  conflict?: boolean;
};
export type Entry = Data & { blob: BlobEntry };
