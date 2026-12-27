import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AuthLayout } from "@/components/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";

export default function ResetPassword() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("token");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password"));
    if (password !== form.get("confirm")) {
      setError("Passwords do not match.");
      return;
    }
    if (new TextEncoder().encode(password).length > 72) {
      setError("Use a password of up to 72 bytes.");
      return;
    }
    setError("");
    setPending(true);
    try {
      await api.reset(token, password);
      navigate("/login?reset=1", { replace: true });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not reset your password.");
    } finally {
      setPending(false);
    }
  };

  return (
    <AuthLayout>
      <h1 className="font-display text-4xl font-bold leading-tight tracking-tight">Choose a new password</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        {token ? "Use at least 8 characters." : "Open the password reset link from your email to continue."}
      </p>
      {token && (
        <form onSubmit={submit} className="mt-8 space-y-4">
          {error && <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 p-3 text-sm">{error}</p>}
          <div className="space-y-2">
            <Label htmlFor="reset-password">New password</Label>
            <Input id="reset-password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} className="h-11 bg-card" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="reset-confirm">Confirm new password</Label>
            <Input id="reset-confirm" name="confirm" type="password" autoComplete="new-password" required minLength={8} maxLength={72} className="h-11 bg-card" />
          </div>
          <Button type="submit" className="h-11 w-full" disabled={pending}>
            {pending ? "Updating password…" : "Update password"}
          </Button>
        </form>
      )}
      <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t pt-5 text-sm font-medium">
        <Link to="/login" className="text-primary hover:underline">Back to sign in</Link>
        <Link to="/forgot-password" className="text-primary hover:underline">Request a new link</Link>
      </div>
    </AuthLayout>
  );
}
