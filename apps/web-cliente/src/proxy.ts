import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

type RolUsuario = 'CONDUCTOR' | 'OPERADOR' | 'ADMIN';

interface UserWithRole {
  id: string;
  email: string;
  rol?: RolUsuario;
  user_metadata?: { rol?: RolUsuario };
  app_metadata?: { rol?: RolUsuario };
}

function getUserRole(user: UserWithRole | null): RolUsuario | undefined {
  if (!user) return undefined;
  return (
    user.rol ??
    user.user_metadata?.rol ??
    user.app_metadata?.rol
  );
}

function isPathAllowed(pathname: string, rol: RolUsuario | undefined): boolean {
  if (!rol) return false;

  // ADMIN tiene acceso a todo
  if (rol === 'ADMIN') return true;

  // OPERADOR: /operador/* y /dashboard
  if (rol === 'OPERADOR') {
    return (
      pathname.startsWith('/operador') ||
      pathname.startsWith('/dashboard')
    );
  }

  // CONDUCTOR: solo /dashboard (perfil y reservas)
  if (rol === 'CONDUCTOR') {
    return pathname.startsWith('/dashboard');
  }

  return false;
}

export async function proxy(request: NextRequest) {
  const response = NextResponse.next();

  const isSupabaseDummy = process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('dummy') || !process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (isSupabaseDummy) {
    // Bypass Supabase auth in demo mode
    return response;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value;
        },
        set(name: string, value: string, options: Record<string, unknown>) {
          response.cookies.set({ name, value, ...options });
        },
        remove(name: string, options: Record<string, unknown>) {
          response.cookies.set({ name, value: '', ...options });
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const userWithRole = user as UserWithRole | null;
  const rol = getUserRole(userWithRole);

  const protectedRoutes = ['/dashboard', '/operador', '/admin'];
  const isProtected = protectedRoutes.some((route) =>
    request.nextUrl.pathname.startsWith(route)
  );

  if (isProtected) {
    if (!user) {
      const url = request.nextUrl.clone();
      url.pathname = '/iniciar-sesion';
      return NextResponse.redirect(url);
    }

    // Verificar permisos por rol
    if (!isPathAllowed(request.nextUrl.pathname, rol)) {
      const url = request.nextUrl.clone();
      // Redirigir a la ruta permitida según el rol
      if (rol === 'CONDUCTOR') {
        url.pathname = '/dashboard';
      } else if (rol === 'OPERADOR') {
        url.pathname = '/operador';
      } else if (rol === 'ADMIN') {
        url.pathname = '/admin';
      } else {
        url.pathname = '/iniciar-sesion';
      }
      return NextResponse.redirect(url);
    }
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'],
};
