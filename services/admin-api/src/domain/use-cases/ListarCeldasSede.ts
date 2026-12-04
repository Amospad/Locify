import type { CeldaRepository } from '../ports/CeldaRepository.js';
import { Celda, TipoVehiculo, EstadoCelda } from '../entities/Celda.js';
import { ErrorDeValidacion } from '../errors/ErrorDeValidacion.js';

export interface ListarCeldasSedeDTO {
  sedeId: string;
  operadorId: string;
  estado?: string;
}

export interface CeldaResultado {
  id: string;
  codigo: string;
  tipoVehiculo: TipoVehiculo;
  estado: EstadoCelda;
  zona: string;
  nivel: string | null;
  precioBase: number;
}

export class ListarCeldasSedeUseCase {
  constructor(private readonly celdaRepository: CeldaRepository) {}

  async ejecutar(dto: ListarCeldasSedeDTO): Promise<CeldaResultado[]> {
    if (!dto.sedeId || !dto.operadorId) {
      throw new ErrorDeValidacion('sedeId y operadorId son obligatorios');
    }

    let celdas: Celda[];

    if (dto.estado) {
      celdas = await this.celdaRepository.buscarPorSedeIdYEstado(dto.sedeId, dto.estado);
    } else {
      celdas = await this.celdaRepository.buscarPorSedeId(dto.sedeId);
    }

    return celdas.map((c) => ({
      id: c.id,
      codigo: c.codigo,
      tipoVehiculo: c.tipoVehiculo,
      estado: c.estado,
      zona: c.zona,
      nivel: c.nivel,
      precioBase: c.precioBase,
    }));
  }
}