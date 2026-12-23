import { useEffect, useRef, useState } from "react";
import {
  Lock,
  Settings as Gear,
  Plus,
  Search,
  KeyRound,
  X,
  Archive,
} from "lucide-react";
import { useVault } from "../state";
import type { Entry } from "../types";
import { Editor } from "./entry";
import { Settings } from "./settings";
import { Backup } from "./backup";
const count = (e: Entry) =>
  e.codes.filter((c) => !c.usedAt && !c.archived).length;
const tags = (e: Entry) =>
  e.tags
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
export function Vault() {
  const { entries, s, lock } = useVault();
  const [page, set] = useState<Entry | string>(""),
    [q, query] = useState(""),
    [tag, filter] = useState(""),
    [sort, order] = useState("Name");
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") set("");
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        set("");
        search.current?.focus();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const list = entries
    .filter(
      (e) =>
        (!tag || (tag === "!" ? count(e) <= 2 : tags(e).includes(tag))) &&
        [e.serviceName, e.accountLabel, e.tags, e.notes]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Name"
        ? a.serviceName.localeCompare(b.serviceName)
        : sort === "Recent"
          ? b.blob.updatedAt - a.blob.updatedAt
          : count(a) - count(b),
    );
  const close = () => set("");
  return (
    <section className="vault">
      <div className="row">
        <h1>My vault</h1>
        <small className="badge">
          {s.conflicts.length ? "Conflict" : s.status}
        </small>
        <div className="grow" />
        <button title="Backup" onClick={() => set("Backup")}>
          <Archive />
        </button>
        <button title="Settings" onClick={() => set("Settings")}>
          <Gear />
        </button>
        <button title="Ctrl/⌘ Shift L" onClick={lock}>
          <Lock />
          Lock
        </button>
      </div>
      <div className="row tools">
        <div className="password grow">
          <Search />
          <input
            ref={search}
            placeholder="Search vault   ⌘ K"
            value={q}
            onChange={(e) => query(e.target.value)}
          />
        </div>
        <select
          aria-label="Filter"
          value={tag}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">All services</option>
          <option value="!">Low codes</option>
          {[...new Set(entries.flatMap(tags))].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select aria-label="Sort" onChange={(e) => order(e.target.value)}>
          <option>Name</option>
          <option>Recent</option>
          <option>Fewest codes</option>
        </select>
        <button className="primary" onClick={() => set("Add service")}>
          <Plus />
          Add service
        </button>
      </div>
      {!list.length && (
        <div className="empty panel">
          <KeyRound />
          <h2>{entries.length ? "No matches" : "Your vault is empty"}</h2>
          <p>
            {entries.length
              ? "Try another search or filter."
              : "Add a service to store your first recovery codes."}
          </p>
          <button onClick={() => set("Backup")}>Import encrypted backup</button>
        </div>
      )}
      {list.map((e) => (
        <button className="panel item" key={e.blob.iv} onClick={() => set(e)}>
          <KeyRound />
          <div className="grow">
            {e.serviceName}
            <p>{e.accountLabel}</p>
          </div>
          {s.conflicts.some((x) => x.iv === e.blob.iv) && (
            <em>Conflict copy</em>
          )}
          <small className={count(e) <= 2 ? "warn" : ""}>
            {count(e)} available
          </small>
        </button>
      ))}
      {page && (
        <div className="overlay">
          <article className="panel" role="dialog">
            <div className="row">
              <h2 className="grow">
                {typeof page === "string" ? page : page.serviceName}
              </h2>
              <button title="Close" onClick={close}>
                <X />
              </button>
            </div>
            {page === "Settings" ? (
              <Settings />
            ) : page === "Backup" ? (
              <Backup />
            ) : (
              <Editor
                entry={typeof page === "string" ? undefined : page}
                close={close}
              />
            )}
          </article>
        </div>
      )}
    </section>
  );
}
