import { useState, type FormEvent } from "react";
import { ArrowRight, CircleAlert, Eye, EyeOff, Loader2, MailCheck } from "lucide-react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { AuthLayout } from "@/components/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth, useSignInMethods } from "@/hooks/useAuth";

type Mode = "login" | "signup" | "forgot";

const pageCopy = {
  login: { title: "Welcome back", description: "Sign in to view your simulations and crop schedules.", action: "Sign in", pending: "Signing in…" },
  signup: { title: "Create your account", description: "Start running simulations and save your growing plans.", action: "Create account", pending: "Creating account…" },
  forgot: { title: "Reset your password", description: "Enter the email address associated with your AeroFarm account.", action: "Send reset link", pending: "Sending link…" },
};

const callbackErrors = new Map([
  ["existing-email", "This email already has an account. Sign in using your email and password."],
  ["google", "Google sign-in could not be completed. Please try again."],
  ["verification", "This verification link has expired or has already been used."],
]);

const linkStyle = "rounded-sm font-semibold text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 shrink-0">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18a11 11 0 0 0 0 9.86z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1a11 11 0 0 0-9.82 6.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" fill="#EA4335"/>
    </svg>
  );
}

export default function AuthPage({ mode = "login" }: { mode?: Mode }) {
  const { user, loading, signIn, signUp, signInWithGoogle, resetPassword } = useAuth();
  const methods = useSignInMethods();
  const [params] = useSearchParams();
  const [pending, setPending] = useState<"email" | "google" | null>(null);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState("");
  const [emailSent, setEmailSent] = useState(false);
  const isSignup = mode === "signup";
  const isForgot = mode === "forgot";
  const copy = pageCopy[mode];
  const feedback = error || callbackErrors.get(params.get("error") ?? "");
  const confirmation = params.has("verified") ? "Email verified. You can sign in now."
    : params.has("reset") ? "Password updated. Sign in with your new password." : null;

  if (user) return <Navigate to="/dashboard" replace />;

  const handleEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password") ?? "");
    if (isSignup && new TextEncoder().encode(password).length > 72) {
      setError("Use a password of up to 72 bytes.");
      return;
    }
    setError("");
    setPending("email");
    const result = isForgot ? await resetPassword(email)
      : isSignup ? await signUp(email, password, String(form.get("name")))
      : await signIn(email, password);
    if (result.error) setError(result.error.message);
    else if (isSignup || isForgot) setEmailSent(true);
    setPending(null);
  };

  const handleGoogle = async () => {
    setError("");
    setPending("google");
    const result = await signInWithGoogle();
    if (result.error) {
      setError(result.error.message);
      setPending(null);
    }
  };

  return (
    <AuthLayout>
      <h1 className="font-display text-[clamp(2.25rem,5vw,3.15rem)] font-bold leading-[1.05] tracking-[-0.055em]">
        {emailSent ? "Check your inbox" : copy.title}
      </h1>
      <p className="mt-4 text-[0.95rem] leading-relaxed text-muted-foreground">
        {emailSent
          ? isForgot
            ? "If there’s an account with that email, we’ll send a link to reset the password."
            : "If the address is eligible, we’ll email you a link to verify it. Open the link, then return to sign in."
          : copy.description}
      </p>
      <div className="mt-8 space-y-5">
        {!emailSent && feedback && (
          <p role="alert" className="flex gap-2 rounded-xl border border-destructive/25 bg-destructive/5 p-3 text-sm">
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
            {feedback}
          </p>
        )}
        {!emailSent && !feedback && confirmation && <p role="status" className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm">{confirmation}</p>}
        {emailSent ? (
          <Button asChild variant="outline" className="h-12 w-full justify-between rounded-xl px-4">
            <Link to="/login"><span className="flex items-center gap-2"><MailCheck className="h-4 w-4" aria-hidden="true" /> Back to sign in</span><ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </Button>
        ) : methods === undefined || loading ? (
          <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Connecting to AeroFarm…
          </p>
        ) : (
          <>
            {methods?.googleEnabled && !isForgot && (
              <Button type="button" variant="outline" onClick={handleGoogle} disabled={pending !== null} className="h-12 w-full justify-between rounded-xl bg-card px-4 text-sm shadow-sm">
                <span className="flex items-center gap-3"><GoogleIcon />{pending === "google" ? "Opening Google…" : isSignup ? "Sign up with Google" : "Sign in with Google"}</span>
                <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </Button>
            )}
            {methods?.emailEnabled && (
              <>
                {methods.googleEnabled && !isForgot && (
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span aria-hidden="true" className="h-px flex-1 bg-border" /> or use email <span aria-hidden="true" className="h-px flex-1 bg-border" />
                  </div>
                )}
                <form onSubmit={handleEmail} className="space-y-4">
                  {isSignup && (
                    <div className="space-y-2">
                      <Label htmlFor="auth-name">Full name</Label>
                      <Input id="auth-name" name="name" autoComplete="name" required maxLength={120} className="h-11 bg-card" />
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label htmlFor="auth-email">Email address</Label>
                    <Input id="auth-email" name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" className="h-11 bg-card" />
                  </div>
                  {!isForgot && (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Label htmlFor="auth-password">Password</Label>
                        {!isSignup && <Link to="/forgot-password" className={linkStyle + " text-xs"}>Forgot password?</Link>}
                      </div>
                      <div className="relative">
                        <Input id="auth-password" name="password" type={passwordVisible ? "text" : "password"} autoComplete={isSignup ? "new-password" : "current-password"} required minLength={isSignup ? 8 : undefined} maxLength={isSignup ? 72 : undefined} aria-describedby={isSignup ? "auth-password-help" : undefined} className="h-11 bg-card pr-12" />
                        <button type="button" onClick={() => setPasswordVisible(visible => !visible)} aria-label={passwordVisible ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-md text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                          {passwordVisible ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                        </button>
                      </div>
                      {isSignup && <p id="auth-password-help" className="text-xs text-muted-foreground">Use at least 8 characters.</p>}
                    </div>
                  )}
                  <Button type="submit" disabled={pending !== null} className="h-11 w-full">{pending === "email" ? copy.pending : copy.action}</Button>
                </form>
              </>
            )}
            {isForgot && !methods?.emailEnabled && <p role="status" className="text-sm text-muted-foreground">Email password reset is currently unavailable.</p>}
            {!isForgot && !methods?.emailEnabled && !methods?.googleEnabled && <p role="status" className="text-sm text-muted-foreground">Authentication is temporarily unavailable. Please try again shortly.</p>}
            {!isForgot && !methods?.emailEnabled && methods?.googleEnabled && isSignup && <p className="text-sm leading-relaxed text-muted-foreground">Use the same Google account whenever you return to find your saved simulations.</p>}
            <p className="border-t border-border pt-5 text-sm text-muted-foreground">
              {isForgot ? <Link to="/login" className={linkStyle}>Back to sign in</Link> : isSignup ? (
                <>Already have an account? <Link to="/login" className={linkStyle}>Sign in</Link></>
              ) : (
                <>New to AeroFarm? <Link to="/signup" className={linkStyle}>Create an account</Link></>
              )}
            </p>
          </>
        )}
      </div>
    </AuthLayout>
  );
}
