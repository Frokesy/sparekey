import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
const userId = v.id("users"),
  schemaVersion = v.literal(1),
  updatedAt = v.number();
export const meta = {
  schemaVersion,
  updatedAt,
  wrappedDek: v.string(),
  wrapIv: v.string(),
  kdfSalt: v.string(),
  kdfAlgorithm: v.string(),
  kdfIterations: v.number(),
  recoveryKeySlot: v.optional(v.string()),
};
export const entry = {
  schemaVersion,
  updatedAt,
  clientId: v.string(),
  ciphertext: v.string(),
  iv: v.string(),
  version: v.number(),
  deletedAt: v.optional(v.number()),
};
export default defineSchema({
  users: defineTable({
    plan: v.optional(v.string()),
    entitlements: v.optional(v.array(v.string())),
  }),
  vaultMeta: defineTable({ ...meta, userId }).index("by_userId", ["userId"]),
  vaultEntries: defineTable({ ...entry, userId })
    .index("by_userId", ["userId"])
    .index("by_userId_clientId", ["userId", "clientId"]),
});
