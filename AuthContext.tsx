import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { CartItem, CustomerAccount } from '../types/zevrn';
import {
  apiGetCustomerMe,
  apiLoginCustomer,
  apiLogoutCustomer,
  apiRegisterCustomer,
  setCustomerBearerToken,
} from '../services/apiClient';

interface AuthContextValue {
  customer: CustomerAccount | null;
  authLoading: boolean;
  refreshCustomer: () => Promise<CartItem[]>;
  loginCustomer: (payload: {
    identifier: string;
    password: string;
    rememberMe: boolean;
  }) => Promise<{ customer: CustomerAccount; cart: CartItem[] }>;
  registerCustomer: (payload: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<CustomerAccount>;
  logoutCustomer: () => Promise<void>;
  setCustomerState: (next: CustomerAccount | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<CustomerAccount | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const refreshCustomer = useCallback(async () => {
    try {
      const res = await apiGetCustomerMe();
      if (res.token) setCustomerBearerToken(res.token);
      setCustomer(res.customer);
      return res.cart || [];
    } catch {
      setCustomer(null);
      return [];
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCustomer();
  }, [refreshCustomer]);

  const loginCustomer = useCallback(
    async (payload: { identifier: string; password: string; rememberMe: boolean }) => {
      const res = await apiLoginCustomer(payload);
      setCustomerBearerToken(res.token);
      setCustomer(res.customer);
      return { customer: res.customer, cart: res.cart || [] };
    },
    []
  );

  const registerCustomer = useCallback(
    async (payload: { fullName: string; email: string; phone: string; password: string }) => {
      const res = await apiRegisterCustomer(payload);
      setCustomerBearerToken(res.token);
      setCustomer(res.customer);
      return res.customer;
    },
    []
  );

  const logoutCustomer = useCallback(async () => {
    try {
      await apiLogoutCustomer();
    } finally {
      setCustomerBearerToken(null);
      setCustomer(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        customer,
        authLoading,
        refreshCustomer,
        loginCustomer,
        registerCustomer,
        logoutCustomer,
        setCustomerState: setCustomer,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useCustomerAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useCustomerAuth must be used inside AuthProvider');
  return ctx;
}
