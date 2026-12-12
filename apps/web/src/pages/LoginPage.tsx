import { useState, type FormEvent } from "react";
import { AlertCircle, Layers, Loader2 } from "lucide-react";
import { useAuth } from "../auth/auth-context";
import { getSafeNextPath, useRouter } from "../lib/router-utils";

export function LoginPage() {
  const { login } = useAuth();
  const { search, navigate } = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      await login(email, password);
      navigate(getSafeNextPath(search), { replace: true });
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Invalid email or password");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-bg text-ink font-sans flex items-center justify-center p-6">
      <section className="w-full max-w-auth bg-surface border border-border rounded-card shadow-card p-8 flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <div className="h-control w-control rounded-control bg-accent text-sidebar-ink flex items-center justify-center">
            <Layers size={16} strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="text-h2 font-semibold text-ink">CertKraft Authoring Tool</h1>
            <p className="text-small text-ink-muted">Sign in to open your workspace.</p>
          </div>
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-control bg-danger-tint border border-danger text-danger px-3 py-2 text-small"
          >
            <AlertCircle size={16} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        <form
          onSubmit={(event) => {
            void handleSubmit(event);
          }}
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1">
            <label htmlFor="email" className="text-small font-medium text-ink">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
              }}
              placeholder="author@certkraft.in"
              className="h-control rounded-control border border-border bg-surface px-3 text-body text-ink placeholder:text-ink-muted"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="password" className="text-small font-medium text-ink">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
              }}
              placeholder="Enter your password"
              className="h-control rounded-control border border-border bg-surface px-3 text-body text-ink placeholder:text-ink-muted"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 h-control rounded-control bg-primary hover:bg-primary-hover text-sidebar-ink px-4 text-body font-medium inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={16} strokeWidth={1.75} className="animate-spin" aria-hidden="true" />
                <span>Signing in...</span>
              </>
            ) : (
              <span>Sign in</span>
            )}
          </button>
        </form>
      </section>
    </main>
  );
}
