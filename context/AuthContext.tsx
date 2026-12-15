import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';

type SessionState =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; session: Session | null };

type ProfileStatus = 'loading' | 'ready' | 'error';

interface AuthValue {
  client: typeof supabase;
  session: Session | null;
  sessionStatus: SessionState['status'];
  profileStatus: ProfileStatus;
  retrySession: () => void;
  retryProfile: () => void;
}

const AuthContext = createContext<AuthValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sessionState, setSessionState] = useState<SessionState>({ status: 'loading' });
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const [profile, setProfile] = useState<{ userId: string; status: ProfileStatus } | null>(null);
  const [profileAttempt, setProfileAttempt] = useState(0);

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setSessionState({ status: 'ready', session: null });
      return;
    }

    let mounted = true;
    let receivedAuthEvent = false;
    const { data } = client.auth.onAuthStateChange((event, session) => {
      if (!mounted || event === 'INITIAL_SESSION') return;
      receivedAuthEvent = true;
      setSessionState({ status: 'ready', session });
    });

    const restoreSession = async () => {
      try {
        const result = await client.auth.getSession();
        if (!mounted || receivedAuthEvent) return;
        setSessionState(
          result.error
            ? { status: 'error' }
            : { status: 'ready', session: result.data.session },
        );
      } catch {
        if (mounted && !receivedAuthEvent) setSessionState({ status: 'error' });
      }
    };

    void restoreSession();
    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, [sessionAttempt]);

  const session = sessionState.status === 'ready' ? sessionState.session : null;
  const userId = session?.user.id;
  const metadataName = session?.user.user_metadata.name;
  const name = typeof metadataName === 'string' ? metadataName.trim() : '';

  useEffect(() => {
    const client = supabase;
    if (!client || !userId) {
      setProfile(null);
      return;
    }

    const request = new AbortController();
    setProfile({ userId, status: 'loading' });

    const ensureProfile = async () => {
      let status: ProfileStatus = 'error';
      try {
        const { error } = await client
          .from('profiles')
          .upsert({ id: userId, name }, { onConflict: 'id', ignoreDuplicates: true })
          .abortSignal(request.signal);
        if (!error) status = 'ready';
      } catch {
        // Keep the profile retry available if the request failed.
      }
      if (!request.signal.aborted) setProfile({ userId, status });
    };

    void ensureProfile();
    return () => request.abort();
  }, [userId, name, profileAttempt]);

  function retrySession() {
    setSessionState({ status: 'loading' });
    setSessionAttempt((attempt) => attempt + 1);
  }

  function retryProfile() {
    if (!userId) return;
    setProfile({ userId, status: 'loading' });
    setProfileAttempt((attempt) => attempt + 1);
  }

  return (
    <AuthContext.Provider
      value={{
        client: supabase,
        session,
        sessionStatus: sessionState.status,
        profileStatus: profile && profile.userId === userId ? profile.status : 'loading',
        retrySession,
        retryProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return auth;
}
