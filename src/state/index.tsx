import { createContext, useState, useEffect, useContext } from "react";
import type { VaultAdapter, Snapshot } from "../sync/localAdapter";
import { open, seal } from "../crypto";
import type { Entry, Data, BlobEntry } from "../types";
import { Gate } from "../features/gate";
import { Vault } from "../features/vault";
type State = {
  adapter: VaultAdapter;
  s: Snapshot;
  dek: CryptoKey;
  entries: Entry[];
  lock: () => void;
  minutes: number;
  time: (n: number) => void;
  clear: boolean;
  toggle: (b: boolean) => void;
  save: (d: Data, b?: BlobEntry, del?: boolean) => Promise<void>;
};
const Context = createContext<State>(null!);
export const useVault = () => useContext(Context);
export function Session({ adapter }: { adapter: VaultAdapter }) {
  const [s, set] = useState<Snapshot>(),
    [dek, key] = useState<CryptoKey>(),
    [minutes, time] = useState(15),
    [clear, toggle] = useState(true);
  useEffect(() => adapter.subscribe(set), [adapter]);
  useEffect(() => {
    if (!dek) return;
    let timer: number;
    const reset = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => key(undefined), minutes * 60000);
    };
    const events = ["pointerdown", "keydown", "scroll", "input"];
    function shortcut(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "l"
      ) {
        e.preventDefault();
        key(undefined);
      }
    }
    reset();
    events.forEach((x) => window.addEventListener(x, reset));
    window.addEventListener("keydown", shortcut);
    return () => {
      clearTimeout(timer);
      events.forEach((x) => window.removeEventListener(x, reset));
      window.removeEventListener("keydown", shortcut);
    };
  }, [dek, minutes]);
  if (!s) return <>Opening storage…</>;
  if (!dek) return <Gate adapter={adapter} meta={s.meta} done={key} />;
  return (
    <Unlocked
      {...{ adapter, s, dek, minutes, time, clear, toggle }}
      lock={() => key(undefined)}
    />
  );
}
function Unlocked(state: Omit<State, "entries" | "save">) {
  const { s, dek, adapter } = state;
  const [entries, set] = useState<Entry[]>([]),
    [error, fail] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all(
      [...s.rows.filter((b) => !b.deletedAt), ...s.conflicts].map(
        async (blob) => ({ ...(await open(dek, blob)), blob }),
      ),
    )
      .then((rows) => {
        if (active) set(rows);
      })
      .catch(() => active && fail(true));
    return () => {
      active = false;
    };
  }, [s, dek]);
  async function save(data: Data, b?: BlobEntry, del = false) {
    const { blob, ...clean } = data as Entry;
    const conflict = s.conflicts.some((c) => c.iv === b?.iv);
    if (!del || !conflict) {
      const next = await seal(
        dek,
        clean,
        conflict ? undefined : b?.clientId,
        conflict ? 0 : b?.version,
        del,
      );
      await adapter.save(next);
    }
    if (conflict && b) await adapter.resolve(b.iv);
  }
  return (
    <Context.Provider value={{ ...state, entries, save }}>
      {error && <p>Decryption failed. Lock and reopen your vault.</p>}
      <Vault />
    </Context.Provider>
  );
}
