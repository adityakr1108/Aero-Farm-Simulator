import { useEffect, useState } from "react";
import { api, authClient } from "@/lib/api";

const authResult = async (call: Promise<{ error: { message?: string } | null }>) => {
  try {
    const { error } = await call;
    return { error: error ? new Error(error.message || "Sign-in request failed.") : null };
  } catch {
    return { error: new Error("AeroFarm’s sign-in service could not be reached.") };
  }
};

export function useAuth() {
  const { data, isPending, error, refetch } = authClient.useSession();
  return {
    user: (data as { user: { id: string; email: string; name: string } } | null)?.user ?? null,
    loading: isPending,
    error,
    refetch,
    signIn: (email: string, password: string) => authResult(authClient.signIn.email({ email, password })),
    signUp: (email: string, password: string, name: string) =>
      authResult(authClient.signUp.email({ email, password, name, callbackURL: "/dashboard" })),
    signInWithGoogle: () =>
      authResult(authClient.signIn.social({ provider: "google", callbackURL: "/dashboard", errorCallbackURL: "/auth" })),
    resetPassword: (email: string) => authResult(authClient.requestPasswordReset({ email, redirectTo: "/reset-password" })),
    signOut: async () => { await authClient.signOut(); },
  };
}

export function useSignInMethods() {
  const [methods, setMethods] = useState<{ emailEnabled: boolean; googleEnabled: boolean } | null>();
  useEffect(() => { api.config().then(setMethods).catch(() => setMethods(null)); }, []);
  return methods;
}
