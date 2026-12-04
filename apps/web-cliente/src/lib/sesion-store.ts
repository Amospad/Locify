'use client';

import type { SesionIniciada } from '@/lib/api';

const LLAVE_SESION = 'locify:sesion';

// Store singleton para la sesión
type Listener = () => void;

class SesionStore {
  private sesionActual: SesionIniciada | null = null;
  private listeners = new Set<Listener>();
  private inicializado = false;

  // Obtener snapshot actual (estable - misma referencia si no hay cambios)
  getSnapshot = (): SesionIniciada | null => {
    if (!this.inicializado) {
      this.inicializado = true;
      this.sesionActual = this.leerDeStorage();
    }
    return this.sesionActual;
  };

  // Suscribirse a cambios
  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  // Leer del localStorage (solo parsing una vez)
  private leerDeStorage(): SesionIniciada | null {
    if (typeof window === 'undefined') return null;
    const crudo = window.localStorage.getItem(LLAVE_SESION);
    if (!crudo) return null;
    try {
      const sesion = JSON.parse(crudo) as SesionIniciada;
      return sesion.token && sesion.usuario ? sesion : null;
    } catch {
      return null;
    }
  }

  // Notificar a todos los listeners
  private notificar(): void {
    this.listeners.forEach((l) => l());
  }

  // Actualizar sesión (llamar después de login/logout)
  setSesion(sesion: SesionIniciada | null): void {
    const nueva = sesion ?? this.leerDeStorage();
    // Solo notificar si realmente cambió (comparación profunda simple)
    if (JSON.stringify(this.sesionActual) !== JSON.stringify(nueva)) {
      this.sesionActual = nueva;
      this.notificar();
    }
  }

  // Forzar recarga desde storage (ej. tras login en otra pestaña)
  recargar(): void {
    const nueva = this.leerDeStorage();
    if (JSON.stringify(this.sesionActual) !== JSON.stringify(nueva)) {
      this.sesionActual = nueva;
      this.notificar();
    }
  }

  // Limpiar sesión (logout)
  limpiar(): void {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(LLAVE_SESION);
    }
    if (this.sesionActual !== null) {
      this.sesionActual = null;
      this.notificar();
    }
  }
}

// Instancia singleton
export const sesionStore = new SesionStore();

// Helpers compatibles con código existente
export function obtenerSesion(): SesionIniciada | null {
  return sesionStore.getSnapshot();
}

export function guardarSesion(sesion: SesionIniciada): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(LLAVE_SESION, JSON.stringify(sesion));
  }
  sesionStore.setSesion(sesion);
}

export function cerrarSesion(): void {
  sesionStore.limpiar();
}

// Hook para escuchar cambios de storage en otras pestañas
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === LLAVE_SESION) {
      sesionStore.recargar();
    }
  });
}