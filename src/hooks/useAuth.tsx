import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, type Account } from "@/lib/api";

type Result = { error: Error | null };
type Auth = {
  user: Account | null;
  loading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<Result>;
  signUp: (email: string, password: string, name: string) => Promise<Result>;
  verifyCode: (code: string) => Promise<Result>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<Result>;
  signInWithGoogle: () => Promise<Result>;
};

const AuthContext = createContext<Auth | null>(null);
const failure = (error: unknown) => error instanceof Error ? error : new Error("Could not reach AeroFarm.");

async function asResult(action: () => Promise<unknown>): Promise<Result> {
  try {
    await action();
    return { error: null };
  } catch (error) {
    return { error: failure(error) };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const refetch = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.session();
      setUser(data.user);
      setError(null);
    } catch (error) {
      setUser(null);
      setError(failure(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refetch(); }, [refetch]);

  return <AuthContext.Provider value={{
    user, loading, error, refetch,
    signIn: (email, password) => asResult(async () => setUser((await api.signIn(email, password)).user)),
    signUp: (email, password, name) => asResult(() => api.signUp(email, password, name)),
    verifyCode: code => asResult(async () => setUser((await api.verifyCode(code)).user)),
    signOut: async () => {
      await api.signOut();
      setUser(null);
    },
    resetPassword: email => asResult(() => api.requestReset(email)),
    signInWithGoogle: async () => {
      window.location.assign("/api/auth/google");
      return { error: null };
    },
  }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("AuthProvider is unavailable.");
  return context;
}

export function useSignInMethods() {
  const [methods, setMethods] = useState<{ emailEnabled: boolean; googleEnabled: boolean } | null>();
  useEffect(() => { api.config().then(setMethods).catch(() => setMethods(null)); }, []);
  return methods;
}
