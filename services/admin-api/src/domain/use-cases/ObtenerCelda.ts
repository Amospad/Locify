import type { CeldaRepository } from '../ports/CeldaRepository.js';
import { Celda, TipoVehiculo, EstadoCelda } from '../entities/Celda.js';
import { ErrorDeValidacion } from '../errors/ErrorDeValidacion.js';
import { ErrorNoEncontrado } from '../errors/ErrorNoEncontrado.js';

export interface ObtenerCeldaDTO {
  celdaId: string;
  operadorId: string;
}

export interface CeldaDetalle {
  id: string;
  codigo: string;
  tipoVehiculo: TipoVehiculo;
  estado: EstadoCelda;
  zona: string;
  nivel: string | null;
  precioBase: number;
  sedeId: string;
}

export class ObtenerCeldaUseCase {
  constructor(private readonly celdaRepository: CeldaRepository) {}

  async ejecutar(dto: ObtenerCeldaDTO): Promise<CeldaDetalle> {
    if (!dto.celdaId || !dto.operadorId) {
      throw new ErrorDeValidacion('celdaId y operadorId son obligatorios');
    }

    const celda = await this.celdaRepository.buscarPorId(dto.celdaId);

    if (!celda) {
      throw new ErrorNoEncontrado(`Celda con ID ${dto.celdaId} no encontrada`);
    }

    // Nota: En una implementación completa, verificaríamos que la celda pertenece a una sede del operador
    // Por ahora asumimos que la validación se hace en el controlador

    return {
      id: celda.id,
      codigo: celda.codigo,
      tipoVehiculo: celda.tipoVehiculo,
      estado: celda.estado,
      zona: celda.zona,
      nivel: celda.nivel,
      precioBase: celda.precioBase,
      sedeId: celda.sedeId,
    };
  }
}