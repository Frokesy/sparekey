import { ConvexReactClient, useConvexAuth, useQuery } from "convex/react";
import { ConvexAuthProvider, useAuthActions } from "@convex-dev/auth/react";
import {
  useSignInWithUsernamePassword,
  useSignUpWithUsernamePassword,
} from "@convex-dev/auth/methods/username-password/react";
import { api } from "../../convex/_generated/api";
import { useMemo, useState } from "react";
import { convexAdapter } from "../sync/convexAdapter";
import { Session } from "../state";
const client = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL);
export default function Cloud() {
  return (
    <ConvexAuthProvider client={client} api={api.auth}>
      <Account />
    </ConvexAuthProvider>
  );
}
function Account() {
  const { isAuthenticated, isLoading } = useConvexAuth(),
    { signOut } = useAuthActions();
  const id = useQuery(api.vault.read, isAuthenticated ? {} : "skip")?.userId;
  const adapter = useMemo(
    () => (id ? convexAdapter(client, id, signOut) : undefined),
    [id],
  );
  const { signIn } = useSignInWithUsernamePassword(api.auth),
    { signUp } = useSignUpWithUsernamePassword(api.auth);
  const [signup, set] = useState(false),
    [error, fail] = useState(false);
  if (isLoading || (isAuthenticated && !adapter)) return <>Connecting…</>;
  if (isAuthenticated) return <Session key={id} adapter={adapter!} />;
  return (
    <form
      className="panel single"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const result = await (signup ? signUp : signIn)({
          username: String(f.get("username")),
          password: String(f.get("password")),
        });
        fail(result.status !== "complete");
      }}
    >
      <h1>{signup ? "Create account" : "Sign in"}</h1>
      <label>
        Username
        <input required name="username" />
      </label>
      <label>
        Account password
        <input required minLength={10} type="password" name="password" />
      </label>
      {error && <p>Could not authenticate. Check your credentials.</p>}
      <button className="primary">Continue</button>
      <button type="button" onClick={() => set(!signup)}>
        {signup ? "Sign in" : "Create account"}
      </button>
    </form>
  );
}
