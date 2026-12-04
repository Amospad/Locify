import type { CeldaRepository } from '../ports/CeldaRepository.js';
import { Celda, TipoVehiculo, EstadoCelda } from '../entities/Celda.js';
import { ErrorDeValidacion } from '../errors/ErrorDeValidacion.js';
import { ErrorNoEncontrado } from '../errors/ErrorNoEncontrado.js';

export interface ActualizarCeldaDTO {
  celdaId: string;
  operadorId: string;
  tipoVehiculo?: TipoVehiculo;
  zona?: string;
  nivel?: string | null;
  precioBase?: number;
  estado?: EstadoCelda;
}

export interface CeldaActualizada {
  id: string;
  codigo: string;
  tipoVehiculo: TipoVehiculo;
  zona: string;
  nivel: string | null;
  precioBase: number;
  estado: EstadoCelda;
}

export class ActualizarCeldaUseCase {
  constructor(private readonly celdaRepository: CeldaRepository) {}

  async ejecutar(dto: ActualizarCeldaDTO): Promise<CeldaActualizada> {
    if (!dto.celdaId || !dto.operadorId) {
      throw new ErrorDeValidacion('celdaId y operadorId son obligatorios');
    }

    const celda = await this.celdaRepository.buscarPorId(dto.celdaId);

    if (!celda) {
      throw new ErrorNoEncontrado(`Celda con ID ${dto.celdaId} no encontrada`);
    }

    // Validar y actualizar campos
    if (dto.tipoVehiculo !== undefined) {
      if (!Object.values(TipoVehiculo).includes(dto.tipoVehiculo)) {
        throw new ErrorDeValidacion(`Tipo de vehículo inválido: ${dto.tipoVehiculo}`);
      }
    }

    if (dto.zona !== undefined) {
      if (!dto.zona || dto.zona.trim().length === 0) {
        throw new ErrorDeValidacion('La zona no puede estar vacía');
      }
    }

    if (dto.precioBase !== undefined) {
      if (!Number.isInteger(dto.precioBase) || dto.precioBase < 0) {
        throw new ErrorDeValidacion('El precio base debe ser un entero no negativo');
      }
    }

    if (dto.estado !== undefined) {
      if (!Object.values(EstadoCelda).includes(dto.estado)) {
        throw new ErrorDeValidacion(`Estado de celda inválido: ${dto.estado}`);
      }
    }

    // Aplicar cambios - crear nueva instancia con los valores actualizados
    const propsActualizados: import('../entities/Celda.js').CeldaProps = {
      id: celda.id,
      codigo: celda.codigo,
      sedeId: celda.sedeId,
      tipoVehiculo: dto.tipoVehiculo ?? celda.tipoVehiculo,
      zona: dto.zona ?? celda.zona,
      nivel: dto.nivel !== undefined ? dto.nivel : celda.nivel,
      precioBase: dto.precioBase !== undefined ? dto.precioBase : celda.precioBase,
      estado: dto.estado ?? celda.estado,
    };
    const celdaActualizada = Celda.reconstituir(propsActualizados);

    await this.celdaRepository.guardar(celdaActualizada);

    return {
      id: celdaActualizada.id,
      codigo: celdaActualizada.codigo,
      tipoVehiculo: celdaActualizada.tipoVehiculo,
      zona: celdaActualizada.zona,
      nivel: celdaActualizada.nivel,
      precioBase: celdaActualizada.precioBase,
      estado: celdaActualizada.estado,
    };
  }
}