import { useState } from "react";
import { Password } from "./gate";
import { useVault } from "../state";
import { unlock, wrap } from "../crypto";
export function Settings() {
  const { minutes, time, clear, toggle, s, adapter, lock } = useVault();
  const [p, set] = useState(""),
    [q, next] = useState(""),
    [r, confirm] = useState(""),
    [msg, say] = useState("");
  return (
    <>
      <label>
        Auto-lock after
        <select value={minutes} onChange={(e) => time(+e.target.value)}>
          {[5, 15, 30].map((n) => (
            <option key={n} value={n}>
              {n} minutes
            </option>
          ))}
        </select>
      </label>
      <label>
        <input
          type="checkbox"
          checked={clear}
          onChange={() => toggle(!clear)}
        />{" "}
        Clear clipboard after 30 seconds
      </label>
      <p>Lock shortcut · Ctrl / ⌘ Shift L</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (q !== r || q.length < 12)
            return say("Match both new passphrases, at least 12 characters.");
          try {
            const m = s.meta!;
            await adapter.setMeta(
              { ...m, ...(await wrap(await unlock(m, p), q)) },
              m.wrappedDek,
            );
            set("");
            next("");
            confirm("");
            say("Passphrase updated");
          } catch {
            say("Could not change passphrase. Check current passphrase.");
          }
        }}
      >
        <Password label="Current passphrase" value={p} set={set} />
        <Password label="New passphrase" value={q} set={next} />
        <Password label="Confirm new passphrase" value={r} set={confirm} />
        <p>{msg}</p>
        <button className="primary">Change passphrase</button>
      </form>
      {adapter.logout && (
        <button
          onClick={() => {
            lock();
            adapter.logout?.();
          }}
        >
          Sign out
        </button>
      )}
    </>
  );
}
