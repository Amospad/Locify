import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function seed() {
  console.log('🌱 Sembrando datos para Demo...')

  // 1. Limpiar datos existentes (opcional, para demo)
  await prisma.appointment.deleteMany({})
  await prisma.barber.deleteMany({})
  await prisma.barbershop.deleteMany({}) // Se usa como 'Sede/Parqueadero'

  // 2. Crear Parqueaderos (Sedes)
  const sedeCentral = await prisma.barbershop.create({
    data: {
      name: 'Parqueadero Central - Medellín',
      slug: 'parqueadero-central',
      capacity: 50,
    }
  })

  const sedeNorte = await prisma.barbershop.create({
    data: {
      name: 'Sede Norte - 500m',
      slug: 'sede-norte',
      capacity: 30,
    }
  })

  // 3. Crear Conductores (User)
  // Nota: En modelo actual, el modelo User está relacionado con Barbershop
  // Creamos un conductor que gestiona su vehículo
  console.log('✅ Parqueaderos creados:', sedeCentral.name, sedeNorte.name)
}

seed()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
