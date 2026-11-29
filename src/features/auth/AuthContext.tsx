import * as React from 'react';
import { flushSync } from 'react-dom';
import {
  onApiTrialExpired,
  onApiUnauthorized,
  scrubLegacyStoredToken,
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
  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = React.useState<boolean>(true);

  const clearLocalSession = React.useCallback(() => {
    scrubLegacyStoredToken();
    setUser(null);
    setIsLoading(false);
  }, []);

  const refreshProfile = React.useCallback(async (): Promise<AuthUser | null> => {
    try {
      const profile = await fetchCurrentUser();
      setUser(profile);
      return profile;
    } catch {
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    scrubLegacyStoredToken();
    void refreshProfile();
  }, [refreshProfile]);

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
    scrubLegacyStoredToken();
    flushSync(() => {
      setUser(session.user);
      setIsLoading(false);
    });
    return session.user;
  }, []);

  const registerTrial = React.useCallback(
    async (payload: RegisterTrialPayload): Promise<AuthUser> => {
      const session = await registerTrialAccount(payload);
      scrubLegacyStoredToken();
      flushSync(() => {
        setUser(session.user);
        setIsLoading(false);
      });
      return session.user;
    },
    []
  );

  const logout = React.useCallback(async (): Promise<void> => {
    await logoutSession();
    flushSync(() => {
      clearLocalSession();
    });
  }, [clearLocalSession]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      isAdmin: Boolean(user?.is_admin),
      isTrialExpired: Boolean(user && !user.is_admin && user.is_trial_expired),
      trialDaysRemaining: user?.trial_days_remaining ?? null,
      login,
      registerTrial,
      logout,
      refreshProfile,
    }),
    [user, isLoading, login, registerTrial, logout, refreshProfile]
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
