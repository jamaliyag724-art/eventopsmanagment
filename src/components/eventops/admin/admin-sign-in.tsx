import { useRef, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Eye, EyeOff, LockKeyhole, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { getCurrentUser } from "@/lib/auth.functions";
import { signOutCurrentSession } from "@/lib/session.functions";

export function AdminSignIn() {
  const cache = useQueryClient();
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    let signedIn = false;
    let allowed = false;
    try {
      // Use Better Auth's password verification and rate limiting, never a hardcoded password.
      const result = await authClient.signIn.email({
        email: email.trim().toLowerCase(),
        password,
      });
      if (result.error) throw new Error("Unable to sign in.");
      signedIn = true;
      cache.clear();
      const user = await getCurrentUser();
      if (!user || user.platformRole !== "PLATFORM_ADMIN") throw new Error("Not authorized.");
      allowed = true;
      // Re-enter through the SSR route guard with the new session and a fresh query cache.
      window.location.replace("/admin");
    } catch {
      if (signedIn && !allowed) {
        try {
          await signOutCurrentSession();
        } catch {
          /* Server-side role checks still deny access. */
        }
        cache.clear();
      }
      setError("Unable to sign in to administration. Use an authorized administrator account.");
      setPassword("");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen max-w-[1250px] flex-col px-5 py-6 sm:px-10">
        <header className="flex items-center justify-between gap-4">
          <Link to="/" aria-label="Utsav home">
            <img
              src="/utsav-horizontal-logo-navbar.svg"
              alt="Utsav"
              className="h-12 max-w-[170px] object-contain"
            />
          </Link>
          <Link
            to="/login"
            className="text-sm font-medium text-muted-foreground hover:text-primary"
          >
            Workspace sign in
          </Link>
        </header>
        <div className="my-auto grid items-stretch gap-5 py-10 lg:grid-cols-[1.05fr_0.95fr]">
          <section className="order-2 relative hidden min-h-[530px] overflow-hidden rounded-2xl bg-secondary lg:order-1 lg:block">
            <img
              src="/utsav-venue.webp"
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
            <div className="absolute bottom-0 p-10 text-white">
              <ShieldCheck className="mb-5 h-8 w-8" />
              <h2 className="max-w-sm font-serif text-4xl leading-tight">
                Platform administration
              </h2>
              <p className="mt-3 max-w-sm text-sm leading-6 text-white/85">
                Manage organizations, accounts and event operations from one restricted workspace.
              </p>
            </div>
          </section>
          <section className="order-1 flex min-h-[470px] flex-col justify-center rounded-2xl border bg-card px-6 py-10 shadow-sm sm:px-12 lg:order-2">
            <div className="mx-auto w-full max-w-sm">
              <div className="mb-6 grid h-12 w-12 place-items-center rounded-xl bg-primary/10 text-primary">
                <LockKeyhole className="h-6 w-6" />
              </div>
              <h1 className="text-3xl font-semibold tracking-tight">Administrator sign in</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Enter your registered administrator email and password.
              </p>
              <form onSubmit={signIn} className="mt-7 space-y-5">
                <label className="block space-y-2 text-sm font-medium">
                  Administrator ID (email)
                  <Input
                    type="email"
                    name="email"
                    autoComplete="username"
                    placeholder="admin@example.com"
                    required
                    maxLength={254}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-11"
                    disabled={busy}
                  />
                </label>
                <label className="block space-y-2 text-sm font-medium">
                  Password
                  <div className="relative">
                    <Input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      autoComplete="current-password"
                      placeholder="Enter password"
                      required
                      maxLength={128}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-11 pr-12"
                      disabled={busy}
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-3 grid place-items-center text-muted-foreground"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </label>
                {error && (
                  <p
                    role="alert"
                    className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
                  >
                    {error}
                  </p>
                )}
                <Button
                  type="submit"
                  className="h-11 w-full gap-2"
                  disabled={busy}
                  aria-busy={busy}
                >
                  {busy ? "Signing in…" : "Sign in to administration"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>
              <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground">
                <ShieldCheck className="h-4 w-4 shrink-0" /> Authorized platform administrators
                only.
              </p>
            </div>
          </section>
        </div>
        <footer className="text-xs text-muted-foreground">
          © {new Date().getFullYear()} Utsav
        </footer>
      </div>
    </main>
  );
}
