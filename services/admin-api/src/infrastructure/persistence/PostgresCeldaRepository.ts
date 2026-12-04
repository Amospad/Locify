import type { CeldaRepository } from '../../domain/ports/CeldaRepository.js';
import { Celda, TipoVehiculo, EstadoCelda } from '../../domain/entities/Celda.js';
import { db } from '../prisma/db.js';

interface CeldaRow {
  id: string;
  codigo: string;
  tipoVehiculo: 'AUTO' | 'MOTO' | 'BICICLETA' | 'DISCAPACITADOS';
  estado: 'LIBRE' | 'OCUPADA' | 'RESERVADA' | 'MANTENIMIENTO';
  zona: string;
  nivel: string | null;
  precioBase: number;
  sedeId: string;
}

export class PostgresCeldaRepository implements CeldaRepository {
  async guardar(celda: Celda): Promise<void> {
    const datos = {
      id: celda.id,
      codigo: celda.codigo,
      tipoVehiculo: celda.tipoVehiculo,
      estado: celda.estado,
      zona: celda.zona,
      nivel: celda.nivel,
      precioBase: celda.precioBase,
      sedeId: celda.sedeId,
    };

    await db.orm.public.Celda.upsert({
      create: datos,
      update: {
        tipoVehiculo: datos.tipoVehiculo,
        estado: datos.estado,
        zona: datos.zona,
        nivel: datos.nivel,
        precioBase: datos.precioBase,
      },
    });
  }

  async guardarMuchas(celdas: Celda[]): Promise<void> {
    await db.orm.$transaction(async (tx) => {
      for (const celda of celdas) {
        const datos = {
          id: celda.id,
          codigo: celda.codigo,
          tipoVehiculo: celda.tipoVehiculo,
          estado: celda.estado,
          zona: celda.zona,
          nivel: celda.nivel,
          precioBase: celda.precioBase,
          sedeId: celda.sedeId,
        };

        await tx.public.Celda.upsert({
          create: datos,
          update: {
            tipoVehiculo: datos.tipoVehiculo,
            estado: datos.estado,
            zona: datos.zona,
            nivel: datos.nivel,
            precioBase: datos.precioBase,
          },
        });
      }
    });
  }

  async buscarPorId(id: string): Promise<Celda | null> {
    const fila = await db.orm.public.Celda.first({ id });
    return fila ? this.aDominio(fila) : null;
  }

  async buscarPorSedeIdYCodigo(sedeId: string, codigo: string): Promise<Celda | null> {
    const fila = await db.orm.public.Celda.first({ sedeId, codigo });
    return fila ? this.aDominio(fila) : null;
  }

  async buscarPorSedeId(sedeId: string): Promise<Celda[]> {
    const filas = await db.orm.public.Celda.where({ sedeId }).all();
    return filas.map((fila) => this.aDominio(fila));
  }

  async buscarPorSedeIdYEstado(sedeId: string, estado: string): Promise<Celda[]> {
    const filas = await db.orm.public.Celda.where({ sedeId, estado }).all();
    return filas.map((fila) => this.aDominio(fila));
  }

  async eliminar(id: string): Promise<void> {
    await db.orm.public.Celda.where({ id }).delete();
  }

  async eliminarPorSedeId(sedeId: string): Promise<void> {
    await db.orm.public.Celda.where({ sedeId }).delete();
  }

  private aDominio(fila: CeldaRow): Celda {
    return Celda.reconstituir({
      id: fila.id,
      codigo: fila.codigo,
      tipoVehiculo: TipoVehiculo[fila.tipoVehiculo],
      estado: EstadoCelda[fila.estado],
      zona: fila.zona,
      nivel: fila.nivel,
      precioBase: fila.precioBase,
      sedeId: fila.sedeId,
    });
  }
}