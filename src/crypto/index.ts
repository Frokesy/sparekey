import type { Meta, BlobEntry, Data } from "../types";
const s = crypto.subtle,
  e = new TextEncoder(),
  random = (n = 12) => crypto.getRandomValues(new Uint8Array(n));
const encode = (b: ArrayBuffer) =>
  btoa(Array.from(new Uint8Array(b), (x) => String.fromCharCode(x)).join(""));
const decode = (x: string) => Uint8Array.from(atob(x), (c) => c.charCodeAt(0));
async function kek(p: string, salt: Uint8Array<ArrayBuffer>) {
  const k = await s.importKey("raw", e.encode(p), "PBKDF2", false, [
    "deriveKey",
  ]);
  return s.deriveKey(
    { name: "PBKDF2", salt, hash: "SHA-256", iterations: 600000 },
    k,
    { name: "AES-GCM", length: 256 },
    false,
    ["wrapKey", "unwrapKey"],
  );
}
export function generate() {
  return s.generateKey({ name: "AES-GCM", length: 256 }, true, [
    "encrypt",
    "decrypt",
  ]);
}
export async function wrap(key: CryptoKey, p: string): Promise<Meta> {
  const salt = random(16),
    iv = random();
  return {
    wrappedDek: encode(
      await s.wrapKey("raw", key, await kek(p, salt), { name: "AES-GCM", iv }),
    ),
    wrapIv: encode(iv.buffer),
    kdfSalt: encode(salt.buffer),
    schemaVersion: 1,
    kdfAlgorithm: "PBKDF2-SHA256",
    kdfIterations: 600000,
    updatedAt: Date.now(),
  };
}
export async function unlock(m: Meta, p: string) {
  if (
    m.schemaVersion !== 1 ||
    m.kdfIterations !== 600000 ||
    m.kdfAlgorithm !== "PBKDF2-SHA256"
  )
    throw Error();
  return s.unwrapKey(
    "raw",
    decode(m.wrappedDek),
    await kek(p, decode(m.kdfSalt)),
    { name: "AES-GCM", iv: decode(m.wrapIv) },
    "AES-GCM",
    true,
    ["encrypt", "decrypt"],
  );
}
export async function seal(
  key: CryptoKey,
  data: Data,
  clientId: string = crypto.randomUUID(),
  base = 0,
  deleted = false,
): Promise<BlobEntry> {
  const iv = random(),
    updatedAt = Date.now();
  return {
    schemaVersion: 1,
    clientId,
    version: base + 1,
    updatedAt,
    ...(deleted ? { deletedAt: updatedAt } : {}),
    iv: encode(iv.buffer),
    ciphertext: encode(
      await s.encrypt(
        { name: "AES-GCM", iv, additionalData: e.encode(clientId) },
        key,
        e.encode(JSON.stringify({ ...data, schemaVersion: 1 })),
      ),
    ),
  };
}
export async function open(key: CryptoKey, b: BlobEntry): Promise<Data> {
  const d = JSON.parse(
    new TextDecoder().decode(
      await s.decrypt(
        {
          name: "AES-GCM",
          iv: decode(b.iv),
          additionalData: e.encode(b.clientId),
        },
        key,
        decode(b.ciphertext),
      ),
    ),
  );
  if (
    typeof b.clientId !== "string" ||
    !Number.isSafeInteger(b.version) ||
    b.schemaVersion !== 1 ||
    d.schemaVersion !== 1 ||
    ![d.serviceName, d.accountLabel, d.url, d.tags, d.notes].every(
      (x) => typeof x === "string",
    ) ||
    !Array.isArray(d.codes) ||
    !d.codes.every((c: { value: string }) => typeof c.value === "string")
  )
    throw Error();
  return d;
}
