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
import type {
  AuthUser,
  EscritorioSummary,
  LoginPayload,
  RegisterTrialPayload,
} from './types';

export interface AuthContextValue {
  user: AuthUser | null;
  escritorio: EscritorioSummary | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isAdmin: boolean;
  isGestor: boolean;
  canAccessFinancial: boolean;
  canManageTeam: boolean;
  canManagePlans: boolean;
  canDeleteRecords: boolean;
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
        prev
          ? {
              ...prev,
              is_trial_expired: true,
              trial_days_remaining: 0,
              escritorio: prev.escritorio
                ? {
                    ...prev.escritorio,
                    is_trial_expired: true,
                    trial_days_remaining: 0,
                  }
                : null,
            }
          : prev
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

  const value = React.useMemo<AuthContextValue>(() => {
    const isAdmin = Boolean(user?.is_admin || user?.role === 'ADMIN');
    const isGestor = Boolean(user?.is_gestor || user?.role === 'GESTOR');
    const canAccessFinancial = Boolean(
      user && (user.permissions?.can_access_financial ?? user.role !== 'ASSISTENTE')
    );
    const canManageTeam = Boolean(
      user && (user.permissions?.can_manage_team ?? (isAdmin || isGestor))
    );
    const canManagePlans = Boolean(
      user && (user.permissions?.can_manage_plans ?? (isAdmin || isGestor))
    );
    const canDeleteRecords = Boolean(
      user && (user.permissions?.can_delete_records ?? user.role !== 'ASSISTENTE')
    );

    return {
      user,
      escritorio: user?.escritorio ?? null,
      isAuthenticated: Boolean(user),
      isLoading,
      isAdmin,
      isGestor,
      canAccessFinancial,
      canManageTeam,
      canManagePlans,
      canDeleteRecords,
      isTrialExpired: Boolean(user && !isAdmin && user.is_trial_expired),
      trialDaysRemaining: user?.trial_days_remaining ?? null,
      login,
      registerTrial,
      logout,
      refreshProfile,
    };
  }, [user, isLoading, login, registerTrial, logout, refreshProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de um AuthProvider.');
  }
  return ctx;
}

export function useOptionalAuth(): AuthContextValue | null {
  return React.useContext(AuthContext) ?? null;
}
