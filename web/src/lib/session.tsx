import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, login as apiLogin, type Api, type Session } from '@/api/client';

const KEY = 'thermo.session';

function load(): Session | null {
  for (const store of [localStorage, sessionStorage]) {
    try {
      const raw = store.getItem(KEY);
      if (raw) return JSON.parse(raw) as Session;
    } catch {
      /* storage unavailable */
    }
  }
  return null;
}

interface SessionCtx {
  session: Session | null;
  client: Api | null;
  signIn(username: string, password: string, remember: boolean): Promise<void>;
  signOut(): void;
}

const Ctx = createContext<SessionCtx | null>(null);

/** Keeps only the eModul token (never the password), in localStorage or for this tab only. */
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();
  const [session, setSession] = useState<Session | null>(load);

  const signIn = useCallback(async (username: string, password: string, remember: boolean) => {
    const s = await apiLogin(username.trim(), password);
    try {
      (remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(s));
    } catch {
      /* private mode: keep in memory only */
    }
    qc.clear();
    setSession(s);
  }, [qc]);

  const signOut = useCallback(() => {
    for (const store of [localStorage, sessionStorage]) {
      try { store.removeItem(KEY); } catch { /* ignore */ }
    }
    qc.clear();
    setSession(null);
  }, [qc]);

  useEffect(() => {
    const onExpired = () => signOut();
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, [signOut]);

  const value = useMemo(
    () => ({ session, client: session ? api(session) : null, signIn, signOut }),
    [session, signIn, signOut],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession outside SessionProvider');
  return v;
}

/** The API client for a signed-in user. Only use inside signed-in screens. */
export function useApi(): Api {
  const { client } = useSession();
  if (!client) throw new Error('Not signed in');
  return client;
}

/** Fired by the query client when eModul rejects the token. */
export const AUTH_EXPIRED_EVENT = 'thermo:auth-expired';
