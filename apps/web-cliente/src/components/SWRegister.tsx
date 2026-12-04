'use client';

import { useEffect } from 'react';

/**
 * Componente para registrar el Service Worker de la PWA.
 * Solo se ejecuta en el navegador (client-side).
 */
export default function SWRegister() {
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    // Registrar SW después de que la página cargue para no bloquear el renderizado
    const registerSW = async () => {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js', {
          scope: '/',
        });

        console.log('[SW] Service Worker registrado:', registration.scope);

        // Manejar actualizaciones del SW
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                // Nueva versión disponible, notificar al usuario
                console.log('[SW] Nueva versión disponible');
                // Opcional: mostrar toast para recargar
                if (confirm('Hay una nueva versión disponible. ¿Recargar?')) {
                  window.location.reload();
                }
              }
            });
          }
        });
      } catch (error) {
        console.error('[SW] Error registrando Service Worker:', error);
      }
    };

    // Esperar a que la página esté interactiva
    if (document.readyState === 'complete') {
      registerSW();
    } else {
      window.addEventListener('load', registerSW, { once: true });
    }
  }, []);

  return null;
}