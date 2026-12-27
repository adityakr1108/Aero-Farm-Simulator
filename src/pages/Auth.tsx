import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, CircleAlert, Loader2 } from "lucide-react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { AuthLayout } from "@/components/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth, useSignInMethods } from "@/hooks/useAuth";
import { api } from "@/lib/api";

type Mode = "login" | "signup" | "forgot";
type Address = { email: string; name: string };
const pageCopy = {
  login: { title: "Sign in to AeroFarm", description: "Pick up where you left off with your simulations and crop plans." },
  signup: { title: "Create your account", description: "Save simulations and plan crop cycles in your own workspace." },
  forgot: { title: "Reset your password", description: "Enter the email address associated with your AeroFarm account." },
};
const callbackErrors = new Map([
  ["existing-email", "An account already uses this address. Sign in with an email code."],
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
  const { user, loading, verifyCode, signInWithGoogle, resetPassword } = useAuth();
  const methods = useSignInMethods();
  const [params] = useSearchParams();
  const [pending, setPending] = useState<"send" | "verify" | "google" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [address, setAddress] = useState<Address>({ email: "", name: "" });
  const [code, setCode] = useState("");
  const [resendSeconds, setResendSeconds] = useState(0);
  const isSignup = mode === "signup";
  const isForgot = mode === "forgot";
  const copy = pageCopy[mode];
  const feedback = error ?? callbackErrors.get(params.get("error") ?? "");
  const waiting = loading || methods === undefined;
  const emailAvailable = methods?.emailEnabled === true;

  useEffect(() => {
    if (resendSeconds === 0) return;
    const timer = window.setTimeout(() => setResendSeconds(seconds => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  if (user) return <Navigate to="/dashboard" replace />;

  const send = async (nextAddress: Address) => {
    setError("");
    setPending("send");
    try {
      if (isForgot) {
        const { error: resetError } = await resetPassword(nextAddress.email);
        if (resetError) throw resetError;
      } else {
        await api.requestCode(nextAddress.email, isSignup ? "signup" : "login", nextAddress.name);
        setCode("");
        setResendSeconds(30);
      }
      setAddress(nextAddress);
      setSent(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not send the email. Try again shortly.");
    } finally {
      setPending(null);
    }
  };

  const handleSend = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void send({ email: String(form.get("email")).trim(), name: String(form.get("name") ?? "").trim() });
  };

  const handleVerify = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setPending("verify");
    const result = await verifyCode(code);
    if (result.error) setError(result.error.message);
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
      <h1 className="font-display text-[clamp(2.25rem,5vw,3.1rem)] font-bold leading-[1.05] tracking-[-0.055em]">
        {sent ? (isForgot ? "Check your inbox" : "Enter your email code") : copy.title}
      </h1>
      <p className="mt-4 text-[0.95rem] leading-relaxed text-muted-foreground">
        {sent ? (isForgot ? "If an account uses that email, we’ll send a password reset link."
          : <>We sent a six-digit code to <strong className="break-all text-foreground">{address.email}</strong>. It expires in 10 minutes.</>) : copy.description}
      </p>
      <div className="mt-7 space-y-5">
        {feedback && <p role="alert" className="flex gap-2 rounded-xl border border-destructive/25 bg-destructive/5 p-3 text-sm">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />{feedback}
        </p>}
        {!feedback && (params.has("verified") || params.has("reset")) && (
          <p role="status" className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm">
            {params.has("verified") ? "Email verified. You can sign in now." : "Password updated. You can sign in now."}
          </p>
        )}
        {sent && isForgot ? <Link to="/login" className={linkStyle}>Back to sign in</Link> : sent ? (
          <form onSubmit={handleVerify} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="auth-otp">Verification code</Label>
              <Input id="auth-otp" value={code} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required autoFocus spellCheck={false} maxLength={6} className="h-12 bg-card font-mono text-lg tracking-[0.35em]" />
            </div>
            <Button type="submit" className="h-11 w-full" disabled={pending !== null || code.length !== 6}>
              {pending === "verify" ? "Verifying…" : "Verify and continue"}
            </Button>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
              <button type="button" className={linkStyle} disabled={pending !== null} onClick={() => { setSent(false); setError(""); setCode(""); }}>Change email</button>
              <button type="button" className={linkStyle + " disabled:text-muted-foreground disabled:no-underline"} disabled={resendSeconds > 0 || pending !== null} onClick={() => void send(address)}>
                {pending === "send" ? "Sending…" : resendSeconds > 0 ? `Resend in ${resendSeconds}s` : "Resend code"}
              </button>
            </div>
          </form>
        ) : (
          <>
            <form onSubmit={handleSend} className="space-y-4">
              {isSignup && <div className="space-y-2">
                <Label htmlFor="auth-name">Full name</Label>
                <Input id="auth-name" name="name" defaultValue={address.name} autoComplete="name" required maxLength={120} className="h-11 bg-card" />
              </div>}
              <div className="space-y-2">
                <Label htmlFor="auth-email">Email address</Label>
                <Input id="auth-email" name="email" type="email" defaultValue={address.email} autoComplete="email" required maxLength={254} placeholder="you@example.com" className="h-11 bg-card" />
              </div>
              <Button type="submit" className="h-11 w-full" disabled={waiting || !emailAvailable || pending !== null}>
                {pending === "send" ? "Sending…" : isForgot ? "Send reset link" : "Send email code"}
              </Button>
              {!waiting && !emailAvailable && <p role="status" className="text-xs leading-relaxed text-muted-foreground">
                {methods?.googleEnabled && !isForgot ? "Email codes are currently unavailable. You can continue with Google." : "Email delivery is currently unavailable."}
              </p>}
            </form>
            {waiting && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Connecting to AeroFarm…
            </p>}
            {!waiting && methods?.googleEnabled && !isForgot && (
              <>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span aria-hidden="true" className="h-px flex-1 bg-border" /> or <span aria-hidden="true" className="h-px flex-1 bg-border" />
                </div>
                <Button type="button" variant="outline" onClick={handleGoogle} disabled={pending !== null} className="h-12 w-full justify-between rounded-xl bg-card px-4 text-sm shadow-sm">
                  <span className="flex items-center gap-3"><GoogleIcon />{pending === "google" ? "Opening Google…" : isSignup ? "Sign up with Google" : "Sign in with Google"}</span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                </Button>
              </>
            )}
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
      <nav aria-label="AeroFarm legal links" className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-xs">
        <Link to="/privacy" className={linkStyle}>Privacy Policy</Link>
        <Link to="/terms" className={linkStyle}>Terms of Service</Link>
      </nav>
    </AuthLayout>
  );
}
