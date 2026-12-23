import "./style.css";
import { createRoot } from "react-dom/client";
import { lazy, Suspense } from "react";
import { KeyRound, Sun, Moon } from "lucide-react";
import { Session } from "./state";
import { localAdapter } from "./sync/localAdapter";
const Cloud = lazy(() => import("./features/auth"));
const cloud = import.meta.env.VITE_SYNC_MODE === "convex";
createRoot(document.getElementById("root")!).render(
  <>
    <header>
      <strong>
        <i>
          <KeyRound />
        </i>
        SpareKey
      </strong>
      <button
        aria-label="Toggle theme"
        onClick={() => document.body.classList.toggle("light")}
      >
        <Sun />
        <Moon />
      </button>
    </header>
    <main>
      <Suspense>
        {cloud ? (
          import.meta.env.VITE_CONVEX_URL ? (
            <Cloud />
          ) : (
            "Configure VITE_CONVEX_URL"
          )
        ) : (
          <Session adapter={localAdapter()} />
        )}
      </Suspense>
    </main>
  </>,
);
