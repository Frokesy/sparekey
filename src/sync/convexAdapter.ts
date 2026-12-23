import type { ConvexReactClient } from "convex/react";
import { api } from "../../convex/_generated/api";
import { db, type Snapshot, type VaultAdapter } from "./localAdapter";
import type { BlobEntry } from "../types";
export function convexAdapter(
  client: ConvexReactClient,
  userId: string,
  logout: () => void,
): VaultAdapter {
  const database = db(
    "queue:" + import.meta.env.VITE_CONVEX_URL + ":" + userId,
  );
  let remote: Pick<Snapshot, "meta" | "rows"> | undefined,
    emit: ((s: Snapshot) => void) | undefined,
    busy = false,
    error = false;
  type Item = { value: BlobEntry; conflict: boolean };
  async function items(): Promise<Item[]> {
    return (await (await database).getAll("store")).sort(
      (a, b) => a.value.version - b.value.version,
    );
  }
  async function show() {
    const pending = await items();
    if (!remote) return;
    const rows = new Map(remote.rows.map((b) => [b.clientId, b]));
    for (const i of pending)
      if (!i.conflict) rows.set(i.value.clientId, i.value);
    emit?.({
      ...remote,
      rows: [...rows.values()],
      conflicts: pending.filter((i) => i.conflict).map((i) => i.value),
      status: error
        ? "Error"
        : !client.connectionState().isWebSocketConnected
          ? "Offline"
          : pending.some((i) => !i.conflict)
            ? "Syncing"
            : "Synced",
    });
  }
  async function flush() {
    if (
      busy ||
      !emit ||
      !remote ||
      !client.connectionState().isWebSocketConnected
    )
      return;
    busy = true;
    try {
      const d = await database;
      while (
        typeof emit === "function" &&
        client.connectionState().isWebSocketConnected
      ) {
        const pending = await items(),
          item = pending.find((i) => !i.conflict);
        if (!item || !emit) break;
        const value = item.value;
        const r = await client.mutation(api.vault.upsertEntry, {
          value,
          baseVersion: value.version - 1,
        });
        if (r.status === "conflict" && r.remoteEntry?.iv !== value.iv) {
          for (const p of pending.filter(
            (p) => p.value.clientId === value.clientId,
          ))
            await d.put(
              "store",
              { ...p, conflict: true },
              p.value.version + ":" + p.value.iv,
            );
        } else await d.delete("store", value.version + ":" + value.iv);
        error = false;
        await show();
      }
    } catch {
      error = true;
    } finally {
      busy = false;
      void show();
    }
  }
  return {
    logout,
    subscribe(cb) {
      emit = cb;
      const tick = () => {
        void show();
        void flush();
      };
      const stop = client.watchQuery(api.vault.read, {}),
        off = stop.onUpdate(() => {
          try {
            const data = stop.localQueryResult();
            if (data?.userId === userId) {
              remote = data;
              tick();
            }
          } catch {
            error = true;
            void show();
          }
        });
      const cached = stop.localQueryResult();
      if (cached?.userId === userId) {
        remote = cached;
        tick();
      }
      const timer = setInterval(tick, 3000);
      return () => {
        emit = undefined;
        off();
        clearInterval(timer);
      };
    },
    async save(value) {
      await (
        await database
      ).put(
        "store",
        { value, conflict: false },
        value.version + ":" + value.iv,
      );
      await show();
      void flush();
    },
    async resolve(iv) {
      const d = await database;
      for (const i of await items())
        if (i.value.iv === iv)
          await d.delete("store", i.value.version + ":" + iv);
      await show();
    },
    async setMeta(value, previous) {
      await client.mutation(api.vault.setMeta, { value, previous });
    },
  };
}
