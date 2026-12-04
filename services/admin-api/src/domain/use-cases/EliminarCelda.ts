import type { CeldaRepository } from '../ports/CeldaRepository.js';
import { ErrorDeValidacion } from '../errors/ErrorDeValidacion.js';
import { ErrorNoEncontrado } from '../errors/ErrorNoEncontrado.js';
import { ErrorDeConflicto } from '../errors/ErrorDeConflicto.js';

export interface EliminarCeldaDTO {
  celdaId: string;
  operadorId: string;
}

export interface EliminarCeldaResultado {
  celdaId: string;
}

export class EliminarCeldaUseCase {
  constructor(private readonly celdaRepository: CeldaRepository) {}

  async ejecutar(dto: EliminarCeldaDTO): Promise<EliminarCeldaResultado> {
    if (!dto.celdaId || !dto.operadorId) {
      throw new ErrorDeValidacion('celdaId y operadorId son obligatorios');
    }

    const celda = await this.celdaRepository.buscarPorId(dto.celdaId);

    if (!celda) {
      throw new ErrorNoEncontrado(`Celda con ID ${dto.celdaId} no encontrada`);
    }

    // Validar que la celda no esté ocupada
    if (celda.estado === 'OCUPADA') {
      throw new ErrorDeConflicto('No se puede eliminar una celda ocupada');
    }

    // Validar que la celda no tenga reservas activas
    // Nota: En una implementación completa, consultaríamos el ReservaRepository
    // Por ahora solo validamos el estado

    await this.celdaRepository.eliminar(dto.celdaId);

    return { celdaId: dto.celdaId };
  }
}