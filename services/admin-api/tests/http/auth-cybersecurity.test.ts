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
  async enviarOtp(email: string, codigo: string): Promise<void> {
    console.log(`OTP enviado a ${email}: ${codigo}`);
  }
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

class HasherConTiming implements PasswordHasher {
  private readonly delayMs = 50;

  async hash(): Promise<string> {
    return HASH_REAL;
  }

  async compare(password: string, hash: string): Promise<boolean> {
    await new Promise((r) => setTimeout(r, this.delayMs));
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

async function levantarApp(hasher?: PasswordHasher): Promise<AppDePrueba> {
  const repositorio = new RepositorioEnMemoria();
  const h = hasher ?? new HasherFalso();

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
    adminService: new AdminService(repositorio, new EmailEnMemoria(), new IdSecuencial(), RELOJ_FIJO, h),
    authService: new AuthService(repositorio, new EmailEnMemoria(), h, servicioTokens, new IdSecuencial(), RELOJ_FIJO),
    servicioTokens,
  });

  return { app, repositorio };
}

async function login(app: AppDePrueba['app'], body: unknown) {
  return app.inject({ method: 'POST', url: '/api/auth/login', payload: body });
}

async function register(app: AppDePrueba['app'], body: unknown) {
  return app.inject({ method: 'POST', url: '/api/auth/register', payload: body });
}

describe('Ciberseguridad en autenticación - Pruebas adicionales', () => {
  describe('Protección contra enumeración de cuentas', () => {
    it('debe devolver el mismo error y código para email inexistente y contraseña incorrecta', async () => {
      const { app } = await levantarApp();
      try {
        const resInexistente = await login(app, { email: 'noexiste@locify.co', password: PASSWORD });
        const resIncorrecta = await login(app, { email: 'operador@locify.co', password: 'Incorrecta123!' });

        assert.equal(resInexistente.statusCode, 401);
        assert.equal(resIncorrecta.statusCode, 401);
        assert.deepEqual(resInexistente.json(), resIncorrecta.json());
        assert.equal(resInexistente.json().error, 'Email o contraseña incorrectos.');
      } finally {
        await app.close();
      }
    });

    it('no debe revelar si el email existe en el mensaje de error', async () => {
      const { app } = await levantarApp();
      try {
        const res = await login(app, { email: 'noexiste@locify.co', password: PASSWORD });
        assert.equal(res.statusCode, 401);
        assert.equal(res.body.includes('no existe'), false);
        assert.equal(res.body.includes('not found'), false);
        assert.equal(res.body.includes('inexistente'), false);
      } finally {
        await app.close();
      }
    });
  });

  describe('Protección contra ataques de temporización (Timing Attacks)', () => {
    it('el tiempo de respuesta debe ser similar para usuario existente e inexistente', async () => {
      const { app } = await levantarApp(new HasherConTiming());
      try {
        const tiempos: number[] = [];

        for (let i = 0; i < 3; i += 1) {
          const inicio = Date.now();
          await login(app, { email: 'operador@locify.co', password: 'Incorrecta123!' });
          tiempos.push(Date.now() - inicio);
        }

        const inicioInexistente = Date.now();
        await login(app, { email: 'noexiste@locify.co', password: 'Incorrecta123!' });
        const tiempoInexistente = Date.now() - inicioInexistente;

        const promedioExistente = tiempos.reduce((a, b) => a + b, 0) / tiempos.length;

        // El tiempo para usuario inexistente no debe ser significativamente menor
        // (diferencia máxima permitida: 2x el promedio, para dar margen)
        assert.ok(
          tiempoInexistente >= promedioExistente * 0.5,
          `Tiempo inexistente (${tiempoInexistente}ms) demasiado menor que existente (${promedioExistente}ms)`,
        );
      } finally {
        await app.close();
      }
    });
  });

  describe('Rate limiting y fuerza bruta', () => {
    it('debe bloquear después de 5 intentos fallidos por minuto', async () => {
      const { app, repositorio } = await levantarApp();
      try {
        // Sembrar usuario ADMIN activo
        const admin = Usuario.reconstituir({
          id: 'admin-1',
          email: 'admin@locify.co',
          passwordHash: HASH_REAL,
          rol: RolUsuario.ADMIN,
          estado: EstadoUsuario.ACTIVO,
        });
        repositorio.usuarios.push(admin);

        let statusCode = 0;
        for (let i = 0; i < 6; i += 1) {
          const res = await login(app, { email: 'admin@locify.co', password: `Falla${i}1234!` });
          statusCode = res.statusCode;
        }

        assert.equal(statusCode, 429);
      } finally {
        await app.close();
      }
    });

    it('el rate limit global bloquea en el 6to intento (configuración actual: max 5)', async () => {
      const { app, repositorio } = await levantarApp();
      try {
        const admin = Usuario.reconstituir({
          id: 'admin-1',
          email: 'admin@locify.co',
          passwordHash: HASH_REAL,
          rol: RolUsuario.ADMIN,
          estado: EstadoUsuario.ACTIVO,
        });
        repositorio.usuarios.push(admin);

        // 5 primeros intentos: 401 (credenciales incorrectas)
        for (let i = 0; i < 5; i += 1) {
          const res = await login(app, { email: 'admin@locify.co', password: `Falla${i}1234!` });
          assert.equal(res.statusCode, 401, `Intento ${i + 1} debería ser 401`);
        }

        // 6to intento: 429 (rate limit excedido)
        const res6 = await login(app, { email: 'admin@locify.co', password: 'Falla5999!' });
        assert.equal(res6.statusCode, 429);
      } finally {
        await app.close();
      }
    });
  });

  describe('Validación de contraseñas en registro', () => {
    it('debe rechazar contraseñas que no cumplen la política (mín 12 chars, mayúscula, minúscula, número, especial)', async () => {
      const { app } = await levantarApp();
      try {
        const casosInvalidos = [
          { password: 'corta1!', descripcion: 'muy corta' },
          { password: 'sinmayuscula123!', descripcion: 'sin mayúscula' },
          { password: 'SINMINUSCULA123!', descripcion: 'sin minúscula' },
          { password: 'SinNumerosEspecial!', descripcion: 'sin número' },
          { password: 'SinEspecial123', descripcion: 'sin carácter especial' },
          { password: 'Password123', descripcion: 'sin carácter especial (solo alfanumérico)' },
        ];

        for (const caso of casosInvalidos) {
          const res = await register(app, {
            email: `test-${Math.random()}@locify.co`,
            password: caso.password,
            nombre: 'Test User',
            celular: '3001234567',
          });
          assert.equal(res.statusCode, 400, `Debería rechazar: ${caso.descripcion} (${caso.password})`);
        }
      } finally {
        await app.close();
      }
    });

    it('debe aceptar contraseñas válidas según política', async () => {
      const { app } = await levantarApp();
      try {
        const casosValidos = [
          'Password123!',
          'aB3!aB3!aB3!',
          'C0ntraseña-Larga#2026',
          'Ñandú2026$Seguro',
        ];

        for (const password of casosValidos) {
          const res = await register(app, {
            email: `test-${Math.random()}@locify.co`,
            password,
            nombre: 'Test User',
            celular: '3001234567',
          });
          assert.equal(res.statusCode, 201, `Debería aceptar: ${password}`);
        }
      } finally {
        await app.close();
      }
    });

    it('debe rechazar contraseñas comunes de la lista negra', async () => {
      const { app } = await levantarApp();
      try {
        // Contraseñas que SÍ están en la lista CONTRASEÑAS_COMUNES (en minúsculas)
        const contrasenasComunes = [
          'Password1234!',   // 'password1234!' está en la lista (línea 20)
          'Admin123456!',    // 'admin123456!' está en la lista (línea 22)
          'Password@123',    // 'password@123' está en la lista (línea 20)
          'Qwerty123!',      // 'qwerty123!' está en la lista (línea 14)
        ];

        for (const password of contrasenasComunes) {
          const res = await register(app, {
            email: `test-${Math.random()}@locify.co`,
            password,
            nombre: 'Test User',
            celular: '3001234567',
          });
          assert.equal(res.statusCode, 400, `Debería rechazar contraseña común: ${password}`);
        }
      } finally {
        await app.close();
      }
    });
  });

  describe('Protección contra inyección en registro', () => {
    it('debe rechazar email con caracteres de inyección NoSQL', async () => {
      const { app } = await levantarApp();
      try {
        const res = await register(app, {
          email: { $gt: '' },
          password: PASSWORD,
          nombre: 'Test',
          celular: '3001234567',
        });
        assert.equal(res.statusCode, 400);
      } finally {
        await app.close();
      }
    });

    it('debe sanitizar payloads gigantes en registro', async () => {
      const { app } = await levantarApp();
      try {
        const res = await app.inject({
          method: 'POST',
          url: '/api/auth/register',
          headers: { 'content-type': 'application/json' },
          payload: JSON.stringify({
            email: 'test@locify.co',
            password: PASSWORD,
            nombre: 'x'.repeat(200),
            celular: '3001234567',
          }),
        });
        assert.equal(res.statusCode, 400); // nombre maxLength 100
      } finally {
        await app.close();
      }
    });
  });

  describe('Seguridad de JWT', () => {
    it('debe rechazar token con algoritmo "none"', async () => {
      const { app, repositorio } = await levantarApp();
      try {
        const operador = Usuario.reconstituir({
          id: 'op-1',
          email: 'operador@locify.co',
          passwordHash: HASH_REAL,
          rol: RolUsuario.OPERADOR,
          estado: EstadoUsuario.ACTIVO,
        });
        repositorio.usuarios.push(operador);

        const payload = Buffer.from(JSON.stringify({ sub: 'op-1', email: 'operador@locify.co', rol: 'ADMIN', iss: 'locify-test', aud: 'locify-test', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
        const sinFirma = `eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.${payload}.`;

        const res = await app.inject({
          method: 'POST',
          url: '/api/operadores/op-1/reinvitar',
          headers: { authorization: `Bearer ${sinFirma}` },
        });
        assert.equal(res.statusCode, 401);
      } finally {
        await app.close();
      }
    });

    it('debe rechazar token firmado con secreto ajeno', async () => {
      const { app, repositorio } = await levantarApp();
      try {
        const operador = Usuario.reconstituir({
          id: 'op-1',
          email: 'operador@locify.co',
          passwordHash: HASH_REAL,
          rol: RolUsuario.OPERADOR,
          estado: EstadoUsuario.ACTIVO,
        });
        repositorio.usuarios.push(operador);

        const claveAtacante = new TextEncoder().encode('secreto-ajeno-de-prueba-32-caracteres!!');
        const { SignJWT } = await import('jose');
        const token = await new SignJWT({ email: 'operador@locify.co', rol: 'ADMIN' })
          .setProtectedHeader({ alg: 'HS256' })
          .setSubject('op-1')
          .setIssuedAt()
          .setIssuer('locify-test')
          .setAudience('locify-test')
          .setExpirationTime('1h')
          .sign(claveAtacante);

        const res = await app.inject({
          method: 'POST',
          url: '/api/operadores/op-1/reinvitar',
          headers: { authorization: `Bearer ${token}` },
        });
        assert.equal(res.statusCode, 401);
      } finally {
        await app.close();
      }
    });

    it('debe rechazar token expirado', async () => {
      const { app, repositorio } = await levantarApp();
      try {
        const operador = Usuario.reconstituir({
          id: 'op-1',
          email: 'operador@locify.co',
          passwordHash: HASH_REAL,
          rol: RolUsuario.OPERADOR,
          estado: EstadoUsuario.ACTIVO,
        });
        repositorio.usuarios.push(operador);

        const clave = new TextEncoder().encode(SECRETO);
        const { SignJWT } = await import('jose');
        const token = await new SignJWT({ email: 'operador@locify.co', rol: 'ADMIN' })
          .setProtectedHeader({ alg: 'HS256' })
          .setSubject('op-1')
          .setIssuedAt()
          .setIssuer('locify-test')
          .setAudience('locify-test')
          .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
          .sign(clave);

        const res = await app.inject({
          method: 'POST',
          url: '/api/operadores/op-1/reinvitar',
          headers: { authorization: `Bearer ${token}` },
        });
        assert.equal(res.statusCode, 401);
      } finally {
        await app.close();
      }
    });
  });

  describe('Validación de OTP', () => {
    it('debe rechazar códigos OTP con formato inválido', async () => {
      const { app } = await levantarApp();
      try {
        const casosInvalidos = [
          { codigo: '12345', descripcion: 'muy corto' },
          { codigo: '1234567', descripcion: 'muy largo' },
          { codigo: 'abcdef', descripcion: 'no numérico' },
          { codigo: '12 345', descripcion: 'con espacio' },
        ];

        for (const caso of casosInvalidos) {
          const res = await app.inject({
            method: 'POST',
            url: '/api/auth/verify-otp',
            payload: { email: 'test@locify.co', codigo: caso.codigo },
          });
          assert.equal(res.statusCode, 400, `Debería rechazar: ${caso.descripcion}`);
        }
      } finally {
        await app.close();
      }
    });
  });

  describe('Modo DEMO (si está habilitado)', () => {
    it('DEMO_MODE debe requerir token demo válido para rutas protegidas', async () => {
      // Este test verifica que DEMO_MODE no desactive la autenticación completamente
      // Si DEMO_MODE=true, solo el token 'demo-token-123' debe funcionar
      const { app } = await levantarApp();
      try {
        // Sin token debe fallar
        const res1 = await app.inject({
          method: 'POST',
          url: '/api/operadores/op-1/reinvitar',
        });
        assert.equal(res1.statusCode, 401);

        // Token inválido debe fallar
        const res2 = await app.inject({
          method: 'POST',
          url: '/api/operadores/op-1/reinvitar',
          headers: { authorization: 'Bearer token-invalido' },
        });
        assert.equal(res2.statusCode, 401);
      } finally {
        await app.close();
      }
    });
  });
});