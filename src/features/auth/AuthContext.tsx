import * as React from 'react';
import { flushSync } from 'react-dom';
import {
  clearStoredAccessToken,
  getStoredAccessToken,
  onApiTrialExpired,
  onApiUnauthorized,
  setStoredAccessToken,
} from '@/shared/api-client';
import {
  fetchCurrentUser,
  loginWithEmail,
  logoutSession,
  registerTrialAccount,
} from './api';
import type { AuthUser, LoginPayload, RegisterTrialPayload } from './types';

export interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isAdmin: boolean;
  isTrialExpired: boolean;
  trialDaysRemaining: number | null;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  registerTrial: (payload: RegisterTrialPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<AuthUser | null>;
}

const AuthContext = React.createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = React.useState<string | null>(() => getStoredAccessToken());
  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = React.useState<boolean>(() => Boolean(getStoredAccessToken()));

  const clearLocalSession = React.useCallback(() => {
    clearStoredAccessToken();
    setToken(null);
    setUser(null);
    setIsLoading(false);
  }, []);

  const refreshProfile = React.useCallback(async (): Promise<AuthUser | null> => {
    const activeToken = getStoredAccessToken();
    if (!activeToken) {
      clearLocalSession();
      return null;
    }
    try {
      const profile = await fetchCurrentUser();
      setToken(activeToken);
      setUser(profile);
      return profile;
    } catch {
      clearLocalSession();
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [clearLocalSession]);

  React.useEffect(() => {
    if (!token) {
      setIsLoading(false);
      return;
    }
    if (user) {
      setIsLoading(false);
      return;
    }
    void refreshProfile();
  }, [token, user, refreshProfile]);

  React.useEffect(() => {
    const unsubUnauthorized = onApiUnauthorized(() => {
      clearLocalSession();
    });
    const unsubTrialExpired = onApiTrialExpired(() => {
      setUser((prev) =>
        prev ? { ...prev, is_trial_expired: true, trial_days_remaining: 0 } : prev
      );
    });
    return () => {
      unsubUnauthorized();
      unsubTrialExpired();
    };
  }, [clearLocalSession]);

  const login = React.useCallback(async (payload: LoginPayload): Promise<AuthUser> => {
    const session = await loginWithEmail(payload);
    setStoredAccessToken(session.access_token);
    flushSync(() => {
      setToken(session.access_token);
      setUser(session.user);
      setIsLoading(false);
    });
    return session.user;
  }, []);

  const registerTrial = React.useCallback(
    async (payload: RegisterTrialPayload): Promise<AuthUser> => {
      const session = await registerTrialAccount(payload);
      setStoredAccessToken(session.access_token);
      flushSync(() => {
        setToken(session.access_token);
        setUser(session.user);
        setIsLoading(false);
      });
      return session.user;
    },
    []
  );

  const logout = React.useCallback(async (): Promise<void> => {
    if (getStoredAccessToken()) {
      await logoutSession();
    }
    flushSync(() => {
      clearLocalSession();
    });
  }, [clearLocalSession]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      isLoading,
      isAdmin: Boolean(user?.is_admin),
      isTrialExpired: Boolean(user && !user.is_admin && user.is_trial_expired),
      trialDaysRemaining: user?.trial_days_remaining ?? null,
      login,
      registerTrial,
      logout,
      refreshProfile,
    }),
    [user, token, isLoading, login, registerTrial, logout, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de um AuthProvider.');
  }
  return ctx;
}
