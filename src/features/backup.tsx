import { useState } from "react";
import { useVault } from "../state";
import { unlock, open, wrap } from "../crypto";
import type { Entry, BlobEntry } from "../types";
import { Password } from "./gate";
export function Backup() {
  const { s, dek, entries, save } = useVault();
  const [p, set] = useState(""),
    [file, pick] = useState<File>(),
    [preview, review] = useState<Entry[]>(),
    [msg, say] = useState(""),
    [busy, wait] = useState(false);
  const find = (e: Entry) =>
    entries.find((a) => a.blob.clientId === e.blob.clientId);
  async function restore(replace: boolean) {
    if (replace && !confirm("Replace all active services with this backup?"))
      return;
    wait(true);
    try {
      for (const e of preview!) {
        const old = find(e);
        const latest = old && old.blob.version > e.blob.version ? old : e;
        const codes = new Map(
          [...(old?.codes ?? []), ...e.codes].map((c) => [c.value, c]),
        );
        for (const c of [...e.codes, ...(old?.codes ?? [])])
          if (c.usedAt) codes.set(c.value, c);
        await save(
          replace ? e : { ...latest, codes: [...codes.values()] },
          s.rows.find((b) => b.clientId === e.blob.clientId) ?? {
            ...e.blob,
            version: 0,
          },
        );
      }
      if (replace)
        for (const e of entries)
          if (!preview!.some((a) => a.blob.clientId === e.blob.clientId))
            await save(e, e.blob, true);
      say("Import submitted");
      review(undefined);
    } catch {
      say("Import interrupted. Check for partial changes.");
    } finally {
      wait(false);
    }
  }
  if (s.conflicts.length) return <p>Resolve conflict copies before backup.</p>;
  const existing = preview?.filter(find).length ?? 0;
  return (
    <>
      <p>
        Leave blank to export with your current master passphrase, or enter a
        custom one.
      </p>
      <Password
        label="Backup passphrase"
        value={p}
        set={(v) => {
          set(v);
          review(undefined);
        }}
      />
      <button
        disabled={!s.meta}
        onClick={async () => {
          if (p && p.length < 12) return say("Use at least 12 characters.");
          const a = document.createElement("a");
          a.href = URL.createObjectURL(
            new Blob(
              [
                JSON.stringify({
                  schemaVersion: 1,
                  meta: p ? await wrap(dek, p) : s.meta,
                  rows: s.rows,
                }),
              ],
              { type: "application/json" },
            ),
          );
          a.download = "sparekey.json";
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        }}
      >
        Export encrypted JSON
      </button>
      <label>
        Import with the backup passphrase above
        <input
          type="file"
          accept=".json"
          onChange={(e) => {
            pick(e.target.files?.[0]);
            review(undefined);
          }}
        />
      </label>
      <button
        disabled={!file || busy}
        onClick={async () => {
          try {
            const data = JSON.parse(await file!.text());
            if (
              !Array.isArray(data.rows) ||
              new Set(data.rows.map((b: BlobEntry) => b.clientId)).size !==
                data.rows.length
            )
              throw Error();
            if (data.schemaVersion !== 1) throw Error();
            const key = await unlock(data.meta, p);
            review(
              await Promise.all(
                data.rows
                  .filter((b: BlobEntry) => !b.deletedAt)
                  .map(async (blob: BlobEntry) => ({
                    ...(await open(key, blob)),
                    blob,
                  })),
              ),
            );
            say("");
          } catch {
            say("Invalid backup or passphrase");
          }
        }}
      >
        Preview import
      </button>
      {preview && (
        <>
          <p>
            {preview.length - existing} new · {existing} existing
          </p>
          <div className="row">
            <button disabled={busy} onClick={() => restore(false)}>
              Merge
            </button>
            <button disabled={busy} onClick={() => restore(true)}>
              Replace
            </button>
          </div>
        </>
      )}
      <p>{msg}</p>
    </>
  );
}
