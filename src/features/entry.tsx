import { Check, Copy, Eye, EyeOff, Trash2 } from "lucide-react";
import { useState, useEffect } from "react";
import type { Entry, Data, Code } from "../types";
import { useVault } from "../state";
import { parse } from "../parsers";
let timer: number;
export function Editor({ entry, close }: { entry?: Entry; close: () => void }) {
  const { save, clear, s } = useVault();
  const conflict = s.conflicts.some((x) => x.iv === entry?.blob.iv);
  const [d, set] = useState<Data>(
      entry ?? {
        serviceName: "",
        accountLabel: "",
        tags: "",
        url: "",
        notes: "",
        rotated: Date.now(),
        codes: [],
      },
    ),
    [raw, paste] = useState(""),
    [mode, change] = useState("Append"),
    [visible, show] = useState(-1),
    [msg, feedback] = useState(""),
    [seconds, tick] = useState(0),
    [busy, wait] = useState(false);
  useEffect(() => {
    if (seconds) {
      const t = setTimeout(() => tick(seconds - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [seconds]);
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      clearTimeout(timer);
      feedback("Copied");
      tick(clear ? 30 : 0);
      if (clear)
        timer = window.setTimeout(
          () =>
            navigator.clipboard
              .writeText("")
              .catch(() => feedback("Clear clipboard manually")),
          30000,
        );
    } catch {
      feedback("Clipboard unavailable");
    }
  }
  function update(i: number, c?: Code) {
    const codes = d.codes.slice();
    if (c) codes[i] = c;
    else codes.splice(i, 1);
    set({ ...d, codes });
  }
  async function submit(del = false) {
    if (raw.trim() && !del) return feedback("Review pasted codes first.");
    if (del && !confirm("Delete this entry?")) return;
    wait(true);
    try {
      await save(d, entry?.blob, del);
      close();
    } catch {
      feedback("Save failed");
      wait(false);
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {conflict && (
        <p>Conflict copy. Save as a separate service or delete this copy.</p>
      )}
      {(
        [
          ["serviceName", "Service name"],
          ["accountLabel", "Email or username"],
          ["url", "URL"],
          ["tags", "Tags (comma separated)"],
          ["notes", "Notes"],
        ] as const
      ).map(([k, l]) => (
        <label key={k}>
          {l}
          <input
            required={k === "serviceName"}
            type={k === "url" ? "url" : "text"}
            value={d[k]}
            onChange={(e) => set({ ...d, [k]: e.target.value })}
          />
        </label>
      ))}
      <label>
        Paste recovery codes
        <textarea
          value={raw}
          onChange={(e) => paste(e.target.value)}
          placeholder="One per line, or separated by spaces or commas"
        />
      </label>
      <div className="row">
        <select aria-label="Rotation" onChange={(e) => change(e.target.value)}>
          <option>Append</option>
          <option>Replace</option>
          <option>Replace & archive</option>
        </select>
        <button
          type="button"
          disabled={!raw.trim()}
          onClick={() => {
            set({
              ...d,
              rotated: Date.now(),
              codes: [
                ...(mode === "Append"
                  ? d.codes
                  : mode === "Replace"
                    ? []
                    : d.codes.map((c) => ({ ...c, archived: true }))),
                ...parse(raw).map(({ value }) => ({ value })),
              ],
            });
            paste("");
            feedback("");
            show(-1);
          }}
        >
          Review codes
        </button>
      </div>
      <p>Last rotated {new Date(d.rotated).toLocaleDateString()}</p>
      {d.codes.map((c, i) => (
        <div className="row code" key={i}>
          <input
            aria-label={"Code " + (i + 1)}
            required
            autoComplete="off"
            type={visible === i ? "text" : "password"}
            value={c.value}
            onChange={(e) => update(i, { ...c, value: e.target.value })}
          />
          {d.codes.some((a, j) => j < i && a.value === c.value) && (
            <em>Duplicate</em>
          )}
          <button
            type="button"
            title="Reveal"
            onClick={() => show(visible === i ? -1 : i)}
          >
            {visible === i ? <EyeOff /> : <Eye />}
          </button>
          <button type="button" title="Copy" onClick={() => copy(c.value)}>
            <Copy />
          </button>
          <button
            type="button"
            title={
              c.usedAt ? new Date(c.usedAt).toLocaleString() : "Change status"
            }
            onClick={() =>
              update(
                i,
                c.archived
                  ? { ...c, archived: false }
                  : { ...c, usedAt: c.usedAt ? undefined : Date.now() },
              )
            }
          >
            {c.archived ? "Archived" : c.usedAt ? "Used" : "Available"}
          </button>
          <button type="button" title="Remove" onClick={() => update(i)}>
            <XIcon />
          </button>
        </div>
      ))}
      <footer>
        <p role="status">
          {msg} {seconds > 0 && "· Clearing in " + seconds + "s"}
        </p>
        <div className="row">
          {entry && (
            <button type="button" disabled={busy} onClick={() => submit(true)}>
              Delete
            </button>
          )}
          <button className="primary grow" disabled={busy}>
            <Check />
            {conflict ? "Keep both" : "Save service"}
          </button>
        </div>
      </footer>
    </form>
  );
}
const XIcon = Trash2;
