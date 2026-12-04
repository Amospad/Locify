import 'dotenv/config';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './src/prisma/contract.js';
import contractJson from './src/prisma/contract.json' with { type: 'json' };
import { hash } from 'argon2';
import { randomUUID } from 'crypto';

const contract = contractFromJson<Contract>(contractJson);
const db = postgres({ contract, url: process.env['DATABASE_URL']! });

async function seed() {
  console.log('🌱 Sembrando conductores y parqueaderos...\n');

  const passwordHash = await hash('Password123!');

  // ============================================
  // 1. CREAR OPERADORES (dueños de parqueaderos)
  // ============================================
  const operadoresData = [
    { email: 'operador.central@locify.co', nombre: 'Operador Central' },
    { email: 'operador.norte@locify.co', nombre: 'Operador Norte' },
    { email: 'operador.sur@locify.co', nombre: 'Operador Sur' },
    { email: 'operador.occidente@locify.co', nombre: 'Operador Occidente' },
    { email: 'operador.oriente@locify.co', nombre: 'Operador Oriente' },
  ];

  const operadoresCreados = [];
  for (const op of operadoresData) {
    const exists = await db.orm.public.Usuario.where({ email: op.email }).first();
    if (!exists) {
      const id = randomUUID();
      await db.orm.public.Usuario.create({
        id,
        email: op.email,
        passwordHash,
        rol: 'OPERADOR',
        estado: 'ACTIVO',
      });
      operadoresCreados.push({ id, email: op.email, nombre: op.nombre });
      console.log(`✅ Operador creado: ${op.email} (${op.nombre})`);
    } else {
      operadoresCreados.push({ id: exists.id, email: op.email, nombre: op.nombre });
      console.log(`⏭️  Operador ya existe: ${op.email}`);
    }
  }

  // ============================================
  // 2. CREAR CONDUCTORES (usuarios finales)
  // ============================================
  const conductoresData = [
    { email: 'conductor1@test.com', nombre: 'Carlos Rodríguez' },
    { email: 'conductor2@test.com', nombre: 'María González' },
    { email: 'conductor3@test.com', nombre: 'Juan Pérez' },
    { email: 'conductor4@test.com', nombre: 'Ana Martínez' },
    { email: 'conductor5@test.com', nombre: 'Luis Sánchez' },
    { email: 'conductor6@test.com', nombre: 'Sofía Ramírez' },
    { email: 'conductor7@test.com', nombre: 'Diego Torres' },
    { email: 'conductor8@test.com', nombre: 'Valentina Flores' },
    { email: 'conductor9@test.com', nombre: 'Andrés Herrera' },
    { email: 'conductor10@test.com', nombre: 'Camila Vargas' },
    { email: 'conductor11@test.com', nombre: 'Sebastián Ruiz' },
    { email: 'conductor12@test.com', nombre: 'Isabel Moreno' },
    { email: 'conductor13@test.com', nombre: 'Mateo Jiménez' },
    { email: 'conductor14@test.com', nombre: 'Lucía Ortiz' },
    { email: 'conductor15@test.com', nombre: 'Nicolás Castro' },
  ];

  console.log('\n👥 Creando conductores...');
  for (const cond of conductoresData) {
    const exists = await db.orm.public.Usuario.where({ email: cond.email }).first();
    if (!exists) {
      const id = randomUUID();
      await db.orm.public.Usuario.create({
        id,
        email: cond.email,
        passwordHash,
        rol: 'CONDUCTOR',
        estado: 'ACTIVO',
      });
      console.log(`✅ Conductor creado: ${cond.email} (${cond.nombre})`);
    } else {
      console.log(`⏭️  Conductor ya existe: ${cond.email}`);
    }
  }

  // ============================================
  // 3. CREAR ADMIN (si no existe)
  // ============================================
  const adminEmail = 'admin@locify.co';
  const existingAdmin = await db.orm.public.Usuario.where({ email: adminEmail }).first();
  if (!existingAdmin) {
    await db.orm.public.Usuario.create({
      id: randomUUID(),
      email: adminEmail,
      passwordHash,
      rol: 'ADMIN',
      estado: 'ACTIVO',
    });
    console.log(`\n✅ Admin creado: ${adminEmail}`);
  } else {
    console.log(`\n⏭️  Admin ya existe: ${adminEmail}`);
  }

  // ============================================
  // 4. CREAR PARQUEADEROS (SEDES) - 5 por operador = 25 total
  // ============================================
  console.log('\n🅿️  Creando parqueaderos (sedes)...');

  const parqueaderosData = [
    // Operador Central
    { operador: 'operador.central@locify.co', nombre: 'Parqueadero El Poblado Centro', direccion: 'Calle 10 # 20-0, El Poblado, Medellín', lat: 6.2442, lng: -75.5136, capacidad: 50, precioHora: 3500 },
    { operador: 'operador.central@locify.co', nombre: 'Parqueadero Parque Lleras', direccion: 'Calle 9 # 35-10, El Poblado, Medellín', lat: 6.2418, lng: -75.5125, capacidad: 40, precioHora: 4000 },
    { operador: 'operador.central@locify.co', nombre: 'Parqueadero Centro Comercial Oviedo', direccion: 'Calle 10A # 22-50, El Poblado, Medellín', lat: 6.2475, lng: -75.5180, capacidad: 80, precioHora: 3800 },
    { operador: 'operador.central@locify.co', nombre: 'Parqueadero Zona Rosa', direccion: 'Calle 8 # 40-20, El Poblado, Medellín', lat: 6.2395, lng: -75.5090, capacidad: 35, precioHora: 4200 },
    { operador: 'operador.central@locify.co', nombre: 'Parqueadero Hotel Intercontinental', direccion: 'Calle 12 # 28-10, El Poblado, Medellín', lat: 6.2490, lng: -75.5165, capacidad: 60, precioHora: 4500 },

    // Operador Norte
    { operador: 'operador.norte@locify.co', nombre: 'Parqueadero Laureles Estadio', direccion: 'Calle 11 # 22-1, Laureles, Medellín', lat: 6.2863, lng: -75.5366, capacidad: 45, precioHora: 3200 },
    { operador: 'operador.norte@locify.co', nombre: 'Parqueadero Universidad de Antioquia', direccion: 'Calle 13 # 25-5, Laureles, Medellín', lat: 6.2890, lng: -75.5380, capacidad: 70, precioHora: 3000 },
    { operador: 'operador.norte@locify.co', nombre: 'Parqueadero Centro Comercial Unicentro', direccion: 'Calle 15 # 30-10, Laureles, Medellín', lat: 6.2920, lng: -75.5400, capacidad: 100, precioHora: 3500 },
    { operador: 'operador.norte@locify.co', nombre: 'Parqueadero Estadio Atanasio', direccion: 'Calle 10 # 20-15, Laureles, Medellín', lat: 6.2840, lng: -75.5340, capacidad: 55, precioHora: 3800 },
    { operador: 'operador.norte@locify.co', nombre: 'Parqueadero Clínica Las Américas', direccion: 'Calle 14 # 28-20, Laureles, Medellín', lat: 6.2905, lng: -75.5395, capacidad: 40, precioHora: 3600 },

    // Operador Sur
    { operador: 'operador.sur@locify.co', nombre: 'Parqueadero Envigado Centro', direccion: 'Calle 12 # 24-2, Envigado, Medellín', lat: 6.2897, lng: -75.5844, capacidad: 50, precioHora: 3000 },
    { operador: 'operador.sur@locify.co', nombre: 'Parqueadero Sabaneta Plaza', direccion: 'Calle 13 # 26-3, Sabaneta, Medellín', lat: 6.2513, lng: -75.6131, capacidad: 60, precioHora: 2800 },
    { operador: 'operador.sur@locify.co', nombre: 'Parqueadero Itagüí Parque Principal', direccion: 'Calle 14 # 28-4, Itagüí, Medellín', lat: 6.2700, lng: -75.5900, capacidad: 45, precioHora: 2700 },
    { operador: 'operador.sur@locify.co', nombre: 'Parqueadero Caldas Centro', direccion: 'Calle 15 # 30-5, Caldas, Medellín', lat: 6.2600, lng: -75.6000, capacidad: 35, precioHora: 2500 },
    { operador: 'operador.sur@locify.co', nombre: 'Parqueadero La Estrella Terminal', direccion: 'Calle 16 # 32-6, La Estrella, Medellín', lat: 6.2400, lng: -75.6200, capacidad: 55, precioHora: 2900 },

    // Operador Occidente
    { operador: 'operador.occidente@locify.co', nombre: 'Parqueadero Belén Los Alpes', direccion: 'Calle 17 # 34-7, Belén, Medellín', lat: 6.2770, lng: -75.5259, capacidad: 40, precioHora: 3100 },
    { operador: 'operador.occidente@locify.co', nombre: 'Parqueadero Estadio Sur', direccion: 'Calle 18 # 36-8, Belén, Medellín', lat: 6.2600, lng: -75.5500, capacidad: 50, precioHora: 3300 },
    { operador: 'operador.occidente@locify.co', nombre: 'Parqueadero Centro Comercial Puerta del Norte', direccion: 'Calle 19 # 38-9, Belén, Medellín', lat: 6.2700, lng: -75.5300, capacidad: 90, precioHora: 3600 },
    { operador: 'operador.occidente@locify.co', nombre: 'Parqueadero Nutibara', direccion: 'Calle 20 # 40-10, Belén, Medellín', lat: 6.2650, lng: -75.5450, capacidad: 30, precioHora: 3000 },
    { operador: 'operador.occidente@locify.co', nombre: 'Parqueadero Clinica Medellín', direccion: 'Calle 21 # 42-11, Belén, Medellín', lat: 6.2550, lng: -75.5400, capacidad: 45, precioHora: 3400 },

    // Operador Oriente
    { operador: 'operador.oriente@locify.co', nombre: 'Parqueadero Robledo Centro', direccion: 'Calle 22 # 44-12, Robledo, Medellín', lat: 6.2937, lng: -75.5709, capacidad: 40, precioHora: 2800 },
    { operador: 'operador.oriente@locify.co', nombre: 'Parqueadero Castilla Plaza', direccion: 'Calle 23 # 46-13, Castilla, Medellín', lat: 6.2648, lng: -75.6092, capacidad: 55, precioHora: 2700 },
    { operador: 'operador.oriente@locify.co', nombre: 'Parqueadero Manrique Terminal', direccion: 'Calle 24 # 48-14, Manrique, Medellín', lat: 6.2937, lng: -75.5568, capacidad: 65, precioHora: 2900 },
    { operador: 'operador.oriente@locify.co', nombre: 'Parqueadero Poblado Milla de Oro', direccion: 'Calle 25 # 50-15, El Poblado, Medellín', lat: 6.2767, lng: -75.6016, capacidad: 50, precioHora: 3500 },
    { operador: 'operador.oriente@locify.co', nombre: 'Parqueadero San Javier Metro', direccion: 'Calle 26 # 52-16, San Javier, Medellín', lat: 6.2298, lng: -75.6115, capacidad: 45, precioHora: 3000 },
  ];

  // Mapa de email -> id de operador
  const operadorMap = new Map(operadoresCreados.map(o => [o.email, o.id]));

  for (const pq of parqueaderosData) {
    const operadorId = operadorMap.get(pq.operador);
    if (!operadorId) {
      console.log(`⚠️  Operador no encontrado para: ${pq.nombre}`);
      continue;
    }

    const exists = await db.orm.public.Sede.where({ nombre: pq.nombre }).first();
    if (!exists) {
      await db.orm.public.Sede.create({
        id: randomUUID(),
        nombre: pq.nombre,
        direccion: pq.direccion,
        latitud: pq.lat + (Math.random() - 0.5) * 0.001, // Pequeña variación
        longitud: pq.lng + (Math.random() - 0.5) * 0.001,
        capacidadTotal: pq.capacidad,
        precioHora: pq.precioHora,
        operadorId,
      });
      console.log(`✅ Parqueadero: ${pq.nombre} (${pq.capacidad} cupos, $${pq.precioHora}/h) - ${pq.operador}`);
    } else {
      console.log(`⏭️  Parqueadero ya existe: ${pq.nombre}`);
    }
  }

  // ============================================
  // RESUMEN FINAL
  // ============================================
  console.log('\n📊 Resumen final:');
  
  const usuarios = await db.orm.public.Usuario.where({}).all();
  console.log(`\n👤 Usuarios totales: ${usuarios.length}`);
  const porRol = usuarios.reduce((acc, u) => {
    acc[u.rol] = (acc[u.rol] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  for (const [rol, count] of Object.entries(porRol)) {
    console.log(`   - ${rol}: ${count}`);
  }

  const sedes = await db.orm.public.Sede.where({}).all();
  console.log(`\n🅿️  Parqueaderos (Sedes) totales: ${sedes.length}`);
  for (const sede of sedes) {
    const op = operadoresCreados.find(o => o.id === sede.operadorId);
    console.log(`   - ${sede.nombre} (${sede.capacidadTotal} cupos, $${sede.precioHora}/h) [${sede.estado}] - Operador: ${op?.email || 'N/A'}`);
  }

  console.log('\n🔑 Credenciales de acceso (password para todos: Password123!)');
  console.log('   Admin:       admin@locify.co');
  console.log('   Operadores:  operador.central@locify.co, operador.norte@locify.co, operador.sur@locify.co, operador.occidente@locify.co, operador.oriente@locify.co');
  console.log('   Conductores: conductor1@test.com ... conductor15@test.com');

  await db.close();
}

seed().catch(console.error);