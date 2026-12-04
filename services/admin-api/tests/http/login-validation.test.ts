import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildServer } from '../../src/interfaces/http/server.js';
import { AdminService } from '../../src/application/services/AdminService.js';
import { AuthService } from '../../src/application/services/AuthService.js';
import { JwtService } from '../../src/infrastructure/security/JwtService.js';
import type { ConsultadorDeBaseDeDatos } from '../../src/application/ports/ConsultadorDeBaseDeDatos.js';
import { Usuario, RolUsuario, EstadoUsuario } from '../../src/domain/entities/Usuario.js';
import type { UsuarioRepository } from '../../src/domain/ports/UsuarioRepository.js';
import type { EmailService } from '../../src/domain/ports/EmailService.js';
import type { GeneradorId } from '../../src/domain/ports/GeneradorId.js';
import type { Reloj } from '../../src/domain/ports/Reloj.js';
import type { PasswordHasher } from '../../src/domain/ports/PasswordHasher.js';

const HASH_REAL = '$argon2id$v=19$m=65536,p=4,t=3$c2FsZGUtZmFrZQ$hash_falso';
const SECRETO = 'secreto-de-prueba-con-mas-de-32-caracteres';
const PASSWORD = 'Password123!';

class RepositorioEnMemoria implements UsuarioRepository {
  readonly usuarios: Usuario[] = [];

  async guardar(usuario: Usuario): Promise<void> {
    this.usuarios.push(usuario);
  }

  async buscarPorEmail(email: string): Promise<Usuario | null> {
    return this.usuarios.find((u) => u.email === email) ?? null;
  }

  async buscarPorId(id: string): Promise<Usuario | null> {
    return this.usuarios.find((u) => u.id === id) ?? null;
  }
}

class EmailEnMemoria implements EmailService {
  async enviarInvitacion(): Promise<void> {}
}

class HasherFalso implements PasswordHasher {
  async hash(): Promise<string> {
    return HASH_REAL;
  }

  async compare(password: string, hash: string): Promise<boolean> {
    return password === PASSWORD && hash === HASH_REAL;
  }
}

class IdSecuencial implements GeneradorId {
  private secuencia = 0;

  generar(): string {
    this.secuencia += 1;
    return `id-${this.secuencia}`;
  }
}

const RELOJ_FIJO: Reloj = { ahora: () => new Date('2026-10-27T12:00:00.000Z') };
const dbFalsa: ConsultadorDeBaseDeDatos = {
  consultar: async () => [{ ok: 1 }],
  cerrar: async () => {},
};

interface AppDePrueba {
  app: Awaited<ReturnType<typeof buildServer>>;
  repositorio: RepositorioEnMemoria;
}

async function levantarApp(): Promise<AppDePrueba> {
  const repositorio = new RepositorioEnMemoria();
  const hasher = new HasherFalso();

  const servicioTokens = new JwtService({
    secreto: SECRETO,
    emisor: 'locify-test',
    audiencia: 'locify-test',
    expiraEn: '1h',
  });

  const usuario = Usuario.reconstituir({
    id: 'op-1',
    email: 'operador@locify.co',
    passwordHash: HASH_REAL,
    rol: RolUsuario.OPERADOR,
    estado: EstadoUsuario.ACTIVO,
  });
  repositorio.usuarios.push(usuario);

  const app = await buildServer({
    db: dbFalsa,
    adminService: new AdminService(repositorio, new EmailEnMemoria(), new IdSecuencial(), RELOJ_FIJO, hasher),
    authService: new AuthService(repositorio, new EmailEnMemoria(), hasher, servicioTokens, new IdSecuencial(), RELOJ_FIJO),
    servicioTokens,
  });

  return { app, repositorio };
}

async function login(app: AppDePrueba['app'], body: unknown) {
  return app.inject({ method: 'POST', url: '/api/auth/login', payload: body });
}

describe('Validación de login - credenciales vacías o inválidas', () => {
  it('debe rechazar body vacío {} con 400', async () => {
    const { app } = await levantarApp();
    try {
      const res = await login(app, {});
      assert.equal(res.statusCode, 400);
      console.log('✓ Empty body rejected:', res.statusCode, res.body);
    } finally {
      await app.close();
    }
  });

  it('debe rechazar email vacío y password vacío con 400', async () => {
    const { app } = await levantarApp();
    try {
      const res = await login(app, { email: '', password: '' });
      assert.equal(res.statusCode, 400);
      console.log('✓ Empty email/password rejected:', res.statusCode, res.body);
    } finally {
      await app.close();
    }
  });

  it('debe rechazar solo email con 400', async () => {
    const { app } = await levantarApp();
    try {
      const res = await login(app, { email: 'operador@locify.co' });
      assert.equal(res.statusCode, 400);
      console.log('✓ Only email rejected:', res.statusCode, res.body);
    } finally {
      await app.close();
    }
  });

  it('debe rechazar solo password con 400', async () => {
    const { app } = await levantarApp();
    try {
      const res = await login(app, { password: 'Password123!' });
      assert.equal(res.statusCode, 400);
      console.log('✓ Only password rejected:', res.statusCode, res.body);
    } finally {
      await app.close();
    }
  });

  it('debe aceptar credenciales válidas con 200', async () => {
    const { app } = await levantarApp();
    try {
      const res = await login(app, { email: 'operador@locify.co', password: PASSWORD });
      assert.equal(res.statusCode, 200);
      assert.ok(res.json().token);
      console.log('✓ Valid credentials accepted:', res.statusCode);
    } finally {
      await app.close();
    }
  });
});