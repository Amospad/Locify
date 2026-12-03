'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { login, guardarSesion, ErrorDeLogin } from '@/lib/api';

/**
 * Pantalla de inicio de sesión con Supabase Auth.
 *
 * Usa signInWithPassword de Supabase en lugar de login manual.
 * No se utiliza localStorage ni /api/auth/login.
 */
export default function PaginaIniciarSesion() {
  const router = useRouter();
  const [email, setEmail] = useState('demo@locify.com');
  const [contrasena, setContrasena] = useState('');
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;

    setMensajeError(null);
    setEnviando(true);

    try {
      if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') {
        const emailNorm = (email.trim() || 'demo@locify.com').toLowerCase();
        const rolInferido = emailNorm.includes('admin') ? 'ADMIN' :
                            emailNorm.includes('operador') || emailNorm.includes('parqueadero') ? 'OPERADOR' :
                            'CONDUCTOR';
        const sesionDemo = {
          token: 'demo-token-123',
          usuario: {
            id: 'demo-user-123',
            email: emailNorm,
            rol: rolInferido as 'CONDUCTOR' | 'OPERADOR' | 'ADMIN'
          }
        };
        guardarSesion(sesionDemo);
        const destino = rolInferido === 'OPERADOR' ? '/operador/dashboard' :
                        rolInferido === 'ADMIN' ? '/admin/kyb' :
                        '/dashboard';
        window.location.href = destino;
        return;
      }

      // Intentar primero con la API principal del backend (admin-api)
      try {
        const sesionApi = await login(email.trim(), contrasena);
        guardarSesion(sesionApi);
        const destino = sesionApi.usuario.rol === 'OPERADOR' ? '/operador/dashboard' :
                        sesionApi.usuario.rol === 'ADMIN' ? '/admin/kyb' :
                        '/dashboard';
        window.location.href = destino;
        return;
      } catch (errApi: any) {
        // Si la API responde credenciales inválidas u otro error de la API, lanzarlo
        if (errApi instanceof ErrorDeLogin && errApi.codigo !== 0) {
          throw errApi;
        }

        // Si el backend no está disponible (codigo === 0) o no usa login HTTP, fallback a Supabase Auth
        const supabase = createClient();
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password: contrasena,
        });

        if (error) {
          throw error;
        }

        // Obtener usuario autenticado
        const { data: { user } } = await supabase.auth.getUser();

        // Consultar rol desde tabla profiles
        const { data: profile } = await supabase
          .from('profiles')
          .select('rol')
          .eq('id', user?.id)
          .single();

        // Determinar rol (DB -> metadata -> default CONDUCTOR)
        const rolDb = (profile?.rol || user?.user_metadata?.rol || user?.app_metadata?.rol || '').toUpperCase();
        const rol: 'CONDUCTOR' | 'OPERADOR' | 'ADMIN' =
          rolDb === 'OPERADOR' || rolDb === 'ADMIN' ? rolDb : 'CONDUCTOR';

        const sesionSupabase = {
          token: data.session?.access_token ?? 'sb-token',
          usuario: {
            id: user?.id ?? 'sb-user',
            email: user?.email ?? email.trim(),
            rol,
          },
        };

        guardarSesion(sesionSupabase);

        const destino = rol === 'OPERADOR' ? '/operador/dashboard' :
                        rol === 'ADMIN' ? '/admin/kyb' :
                        '/dashboard';
        window.location.href = destino;
        return;
      }
    } catch (error: any) {
      setMensajeError(
        error?.message ?? 'Error inesperado. Inténtalo de nuevo.',
      );
      setEnviando(false);
    }
  }

  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-16">
      <div className="w-full max-w-sm rounded-3xl border border-grafito/10 bg-white p-8 shadow-sm">
        <Link
          href="/"
          className="mb-6 inline-flex text-sm font-medium text-grafito/60 transition-colors hover:text-acero"
        >
          ← Volver al inicio
        </Link>

        <h1 className="text-2xl font-semibold tracking-tight text-grafito">
          Iniciar sesión
        </h1>
        <p className="mt-1 text-sm text-grafito/60">
          Entra con la cuenta de tu rol: operador, conductor o administración.
        </p>

        <form onSubmit={alEnviar} className="mt-6 flex flex-col gap-4" noValidate>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-grafito">
            Email
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.co"
              className="rounded-xl border border-grafito/20 bg-white px-3.5 py-2.5 text-grafito placeholder:text-grafito/40 focus:border-acero focus:outline-2 focus:outline-offset-2 focus:outline-acero"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-sm font-medium text-grafito">
            Contraseña
            <input
              type="password"
              required
              autoComplete="current-password"
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
              placeholder="••••••••"
              className="rounded-xl border border-grafito/20 bg-white px-3.5 py-2.5 text-grafito placeholder:text-grafito/40 focus:border-acero focus:outline-2 focus:outline-offset-2 focus:outline-acero"
            />
          </label>

          {mensajeError ? (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
            >
              {mensajeError}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={enviando}
            className="mt-1 rounded-full bg-acero px-6 py-3 font-semibold text-white shadow-sm transition-colors hover:bg-azul-profundo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acero disabled:cursor-not-allowed disabled:opacity-60"
          >
            {enviando ? 'Ingresando…' : 'Ingresar'}
          </button>
        </form>
      </div>
    </main>
  );
}
