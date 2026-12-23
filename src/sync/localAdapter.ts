import { openDB } from "idb";
import type { BlobEntry, Meta } from "../types";
export type Snapshot = {
  meta: Meta | null;
  rows: BlobEntry[];
  conflicts: BlobEntry[];
  status: string;
};
export interface VaultAdapter {
  subscribe(cb: (s: Snapshot) => void): () => void;
  setMeta(value: Meta, previous: string | null): Promise<void>;
  save(value: BlobEntry): Promise<void>;
  resolve(iv: string): Promise<void>;
  logout?: () => void;
  plan?: string | null;
  entitlements?: string[] | null;
}
export function db(name: string) {
  return openDB(name, 1, {
    upgrade(d) {
      d.createObjectStore("store");
    },
  });
}
export function divergent(old: BlobEntry | undefined, value: BlobEntry) {
  return (old?.version ?? 0) !== value.version - 1 && old?.iv !== value.iv;
}
export function localAdapter(): VaultAdapter {
  const database = db("sparekey"),
    channel = new BroadcastChannel("sparekey");
  let update = () => {};
  function changed() {
    channel.postMessage(1);
    update();
  }
  channel.onmessage = () => update();
  return {
    subscribe(cb) {
      update = async () => {
        const all = await (await database).getAll("store");
        cb({
          meta: all.find((x) => x.wrappedDek) ?? null,
          rows: all.filter((x) => x.clientId),
          conflicts: all.filter((x) => x.copy).map((x) => x.copy),
          status: "Local",
        });
      };
      update();
      return () => {
        update = () => {};
      };
    },
    async setMeta(value, previous) {
      const tx = (await database).transaction("store", "readwrite");
      if (((await tx.store.get("meta"))?.wrappedDek ?? null) !== previous)
        throw Error();
      await tx.store.put(value, "meta");
      await tx.done;
      changed();
    },
    async save(value) {
      const tx = (await database).transaction("store", "readwrite");
      if (divergent(await tx.store.get(value.clientId), value))
        await tx.store.put({ copy: value }, "copy" + value.iv);
      else await tx.store.put(value, value.clientId);
      await tx.done;
      changed();
    },
    async resolve(iv) {
      await (await database).delete("store", "copy" + iv);
      changed();
    },
  };
}
