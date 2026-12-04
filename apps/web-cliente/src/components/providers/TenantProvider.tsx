'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

type TenantContextType = {
  tenantId: string | null;
  setTenantId: (id: string | null) => void;
  loading: boolean;
};

export const TenantContext = createContext<TenantContextType | undefined>(undefined);

export function TenantProvider({ children }: { children: ReactNode }) {
  const [tenantId, setTenantIdState] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('tenantId');
    }
    return null;
  });
  const [loading] = useState(() => false);

  useEffect(() => {
    // Inicialización básica del tenant. Se puede extender a subdominio, metadata de usuario o localStorage.
    // State already initialized from localStorage via lazy initializer
  }, []);

  const setTenantId = (id: string | null) => {
    if (typeof window !== 'undefined' && id) {
      localStorage.setItem('tenantId', id);
    }
    setTenantIdState(id);
  };

  return (
    <TenantContext.Provider value={{ tenantId, setTenantId, loading }}>
      {children}
    </TenantContext.Provider>
  );
}

export function useTenant() {
  const ctx = useContext(TenantContext);
  if (!ctx) {
    throw new Error('useTenant must be used within a TenantProvider');
  }
  return ctx;
}
