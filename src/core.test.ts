import { test, expect } from "vitest";
import { generate, seal, open, wrap, unlock } from "./crypto";
import { parse } from "./parsers";
import { divergent } from "./sync/localAdapter";
test("envelope and integrity", async () => {
  const k = await generate(),
    m = await wrap(k, "first"),
    data = {
      serviceName: "A",
      accountLabel: "",
      tags: "",
      notes: "",
      url: "",
      codes: [],
      rotated: 1,
    },
    b = await seal(k, data);
  expect(await open(await unlock(m, "first"), b)).toMatchObject(data);
  await expect(unlock(m, "wrong")).rejects.toThrow();
  await expect(
    open(k, { ...b, ciphertext: "AAAA" + b.ciphertext.slice(4) }),
  ).rejects.toThrow();
  const next = await wrap(await unlock(m, "first"), "second");
  expect(await open(await unlock(next, "second"), b)).toMatchObject(data);
  await expect(unlock(next, "first")).rejects.toThrow();
});
test("paste", () => {
  expect(
    parse(" 1. ab-cd,\t2) 1234\n• ab-cd  xy").map((x) => [
      x.value,
      x.duplicate,
    ]),
  ).toEqual([
    ["ab-cd", false],
    ["1234", false],
    ["ab-cd", true],
    ["xy", false],
  ]);
  expect(parse("  ")).toEqual([]);
});
test("stale writes and retries", async () => {
  const b = await seal(await generate(), {} as never);
  expect(divergent(b, b)).toBe(false);
  expect(divergent(b, { ...b, iv: "other" })).toBe(true);
  expect(divergent(b, { ...b, version: 2, iv: "next" })).toBe(false);
});
test("changing entry identity fails authentication", async () => {
  const k = await generate();
  const b = await seal(k, {
    serviceName: "Test",
    accountLabel: "",
    notes: "",
    url: "",
    tags: "",
    codes: [{ value: "sample" }],
    rotated: 0,
  });
  await expect(
    open(k, { ...b, clientId: crypto.randomUUID() }),
  ).rejects.toThrow();
});
test("parallel edits, tombstones and missing bases", () => {
  const base = {
    clientId: "x",
    schemaVersion: 1 as const,
    updatedAt: 1,
    ciphertext: "",
    iv: "base",
    version: 3,
  };
  expect(divergent({ ...base, deletedAt: 1 }, { ...base, iv: "edit" })).toBe(
    true,
  );
  expect(divergent(undefined, base)).toBe(true);
  expect(divergent(undefined, { ...base, version: 1 })).toBe(false);
});
test("preserve leading zeroes and grouped digits", () => {
  expect(parse("001-234\t000089, 55-aa; 77-bb").map((x) => x.value)).toEqual([
    "001-234",
    "000089",
    "55-aa",
    "77-bb",
  ]);
});
