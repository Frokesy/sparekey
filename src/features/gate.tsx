import {
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
  LockKeyhole,
  HardDrive,
  Cloud,
  TriangleAlert,
} from "lucide-react";
import { useState } from "react";
import { generate, wrap, unlock } from "../crypto";
import type { Meta } from "../types";
import type { VaultAdapter } from "../sync/localAdapter";
export function Password({
  label,
  value,
  set,
}: {
  label: string;
  value: string;
  set: (s: string) => void;
}) {
  const [visible, show] = useState(false);
  return (
    <label>
      {label}
      <div className="password">
        <LockKeyhole />
        <input
          type={visible ? "text" : "password"}
          autoComplete="off"
          placeholder={
            label.startsWith("Confirm")
              ? "Repeat your passphrase"
              : "Enter your passphrase"
          }
          required
          value={value}
          onChange={(e) => set(e.target.value)}
        />
        <button
          type="button"
          aria-label={"Toggle " + label}
          onClick={() => show(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </div>
    </label>
  );
}
export function Gate({
  adapter,
  meta,
  done,
}: {
  adapter: VaultAdapter;
  meta: Meta | null;
  done: (k: CryptoKey) => void;
}) {
  const [p, set] = useState(""),
    [q, confirm] = useState(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const strength = p.length < 8 ? 1 : p.length < 12 ? 2 : p.length < 16 ? 3 : 4;
  return (
    <section className="gate panel">
      <aside>
        <div className="art">
          <div className="card back" />
          <div className="card">
            <KeyIcon />
            {[1, 2, 3].map((i) => (
              <div key={i}>••••　••••</div>
            ))}
          </div>
          <div className="pad">
            <span />
          </div>
          <b>✦</b>
          <b>✦</b>
          <b>✦</b>
        </div>
        <h2>
          Your recovery codes,
          <br />
          <em>under lock and key.</em>
        </h2>
        <p>
          One private vault for all your 2FA backup codes. Only you hold the
          key.
        </p>
        <small>
          <ShieldCheck />
          Zero-knowledge encryption
        </small>
      </aside>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!meta && (p.length < 12 || p !== q))
            return fail(
              p.length < 12
                ? "Use at least 12 characters."
                : "Passphrases do not match.",
            );
          wait(true);
          try {
            const k = meta ? await unlock(meta, p) : await generate();
            if (!meta) await adapter.setMeta(await wrap(k, p), null);
            done(k);
          } catch {
            fail(
              meta
                ? "Unable to unlock. Check your passphrase."
                : "Unable to create vault. Check storage and reload.",
            );
            wait(false);
          }
        }}
      >
        <small className="badge">
          {adapter.logout ? <Cloud /> : <HardDrive />}
          {adapter.logout ? "Cloud sync" : "Local only"}
        </small>
        <h1>{meta ? "Unlock your vault" : "Create your vault"}</h1>
        <p>
          {meta
            ? "Enter your master passphrase to access your codes."
            : "Choose a master passphrase to secure your codes."}
        </p>
        <Password label="Master passphrase" value={p} set={set} />
        {!meta && (
          <>
            <div className="meter">
              {[1, 2, 3, 4].map((i) => (
                <span key={i} className={p && strength >= i ? "on" : ""} />
              ))}
              {p
                ? ["", "Weak", "Fair", "Good", "Strong"][strength]
                : "12+ characters"}
            </div>
            <Password label="Confirm passphrase" value={q} set={confirm} />
            <div className="warn">
              <TriangleAlert />
              <div>
                <strong>Keep your passphrase safe.</strong> If you lose it,
                you’ll permanently lose access to your vault.
              </div>
            </div>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className="primary">
          {busy ? "Please wait…" : meta ? "Unlock vault" : "Create vault"}
          <ArrowRight />
        </button>
        {adapter.logout && (
          <button type="button" onClick={adapter.logout}>
            Sign out
          </button>
        )}
      </form>
    </section>
  );
}
function KeyIcon() {
  return <div className="dots">● ● ●</div>;
}
