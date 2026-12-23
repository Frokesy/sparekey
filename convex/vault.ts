import { getAuthUserId } from "@convex-dev/auth/server";
import { query, mutation } from "./_generated/server";
import { meta, entry } from "./schema";
import { v } from "convex/values";
export const read = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw Error();
    const m = await ctx.db
      .query("vaultMeta")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
    const rows = await ctx.db
      .query("vaultEntries")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .collect();
    function strip<
      T extends { _id: unknown; _creationTime: number; userId: string },
    >({ _id, _creationTime, userId, ...rest }: T) {
      return rest;
    }
    return { userId, meta: m && strip(m), rows: rows.map(strip) };
  },
});
export const setMeta = mutation({
  args: { value: v.object(meta), previous: v.union(v.null(), v.string()) },
  handler: async (ctx, { value, previous }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw Error();
    const old = await ctx.db
      .query("vaultMeta")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
    if ((old?.wrappedDek ?? null) !== previous) throw Error();
    if (old) await ctx.db.replace(old._id, { userId, ...value });
    else await ctx.db.insert("vaultMeta", { userId, ...value });
  },
});
export const upsertEntry = mutation({
  args: { value: v.object(entry), baseVersion: v.number() },
  handler: async (ctx, { value, baseVersion }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw Error();
    if (!Number.isSafeInteger(baseVersion) || value.version !== baseVersion + 1)
      throw Error();
    const old = await ctx.db
      .query("vaultEntries")
      .withIndex("by_userId_clientId", (q) =>
        q.eq("userId", userId).eq("clientId", value.clientId),
      )
      .unique();
    if ((old?.version ?? 0) !== baseVersion)
      return { status: "conflict", remoteEntry: old };
    if (old) await ctx.db.replace(old._id, { userId, ...value });
    else await ctx.db.insert("vaultEntries", { userId, ...value });
    return { status: "ok" };
  },
});
