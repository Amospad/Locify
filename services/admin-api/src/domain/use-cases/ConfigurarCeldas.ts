import type { CeldaRepository } from '../ports/CeldaRepository.js';
import type { GeneradorId } from '../ports/GeneradorId.js';
import { Celda, TipoVehiculo, EstadoCelda } from '../entities/Celda.js';
import { ErrorDeValidacion } from '../errors/ErrorDeValidacion.js';

export interface CeldaDTO {
  codigo: string;
  tipoVehiculo: TipoVehiculo;
  zona: string;
  nivel?: string;
  precioBase: number;
  estado?: EstadoCelda;
}

export interface ConfigurarCeldasDTO {
  sedeId: string;
  operadorId: string;
  celdas: CeldaDTO[];
}

export interface CeldaResultado {
  id: string;
  codigo: string;
  tipoVehiculo: TipoVehiculo;
  zona: string;
  nivel: string | null;
  precioBase: number;
  estado: EstadoCelda;
}

export interface ConfigurarCeldasResultado {
  celdas: CeldaResultado[];
  resumen: {
    total: number;
    porTipo: Record<TipoVehiculo, number>;
    porZona: Record<string, number>;
  };
}

export class ConfigurarCeldasUseCase {
  constructor(
    private readonly celdaRepository: CeldaRepository,
    private readonly generadorId: GeneradorId,
  ) {}

  async ejecutar(dto: ConfigurarCeldasDTO): Promise<ConfigurarCeldasResultado> {
    // Validar que la sede existe y pertenece al operador
    await this.validarSedeExisteYPertenece(dto.sedeId, dto.operadorId);

    // Validar celdas
    this.validarCeldas(dto.celdas);

    // Obtener celdas existentes para detectar cuáles son nuevas y cuáles actualizaciones
    const celdasExistentes = await this.celdaRepository.buscarPorSedeId(dto.sedeId);
    const mapaExistentes = new Map(celdasExistentes.map((c) => [c.codigo, c]));

    const celdasParaGuardar: Celda[] = [];

    for (const celdaDTO of dto.celdas) {
      const existente = mapaExistentes.get(celdaDTO.codigo);

      if (existente) {
        // Actualizar existente - preservar estado si no se especifica
        const estado = celdaDTO.estado ?? existente.estado;
        const celdaActualizada = Celda.reconstituir({
          ...existente,
          tipoVehiculo: celdaDTO.tipoVehiculo,
          zona: celdaDTO.zona,
          nivel: celdaDTO.nivel ?? null,
          precioBase: celdaDTO.precioBase,
          estado,
        });
        celdasParaGuardar.push(celdaActualizada);
        mapaExistentes.delete(celdaDTO.codigo);
      } else {
        // Crear nueva
        const id = this.generadorId.generar();
        const nuevaCelda = Celda.crear({
          id,
          codigo: celdaDTO.codigo,
          tipoVehiculo: celdaDTO.tipoVehiculo,
          zona: celdaDTO.zona,
          nivel: celdaDTO.nivel ?? null,
          precioBase: celdaDTO.precioBase,
          estado: celdaDTO.estado ?? EstadoCelda.LIBRE,
          sedeId: dto.sedeId,
        });
        celdasParaGuardar.push(nuevaCelda);
      }
    }

    // Eliminar celdas que ya no están en el CSV
    for (const [, celdaAEliminar] of mapaExistentes) {
      await this.celdaRepository.eliminar(celdaAEliminar.id);
    }

    // Guardar todas las celdas (nuevas + actualizadas)
    await this.celdaRepository.guardarMuchas(celdasParaGuardar);

    // Generar resumen
    const resumen = this.generarResumen(celdasParaGuardar);

    return {
      celdas: celdasParaGuardar.map((c) => ({
        id: c.id,
        codigo: c.codigo,
        tipoVehiculo: c.tipoVehiculo,
        zona: c.zona,
        nivel: c.nivel,
        precioBase: c.precioBase,
        estado: c.estado,
      })),
      resumen,
    };
  }

  private async validarSedeExisteYPertenece(sedeId: string, operadorId: string): Promise<void> {
    // En una implementación real, esto consultaría el SedeRepository
    // Por ahora asumimos que la validación se hace en el controlador
    if (!sedeId || !operadorId) {
      throw new ErrorDeValidacion('sedeId y operadorId son obligatorios');
    }
  }

  private validarCeldas(celdas: CeldaDTO[]): void {
    if (!celdas || celdas.length === 0) {
      throw new ErrorDeValidacion('Debe proporcionar al menos una celda');
    }

    if (celdas.length > 500) {
      throw new ErrorDeValidacion('No se pueden configurar más de 500 celdas por operación');
    }

    const codigosVistos = new Set<string>();

    for (const celda of celdas) {
      // Validar código único
      if (codigosVistos.has(celda.codigo)) {
        throw new ErrorDeValidacion(`Código de celda duplicado: ${celda.codigo}`);
      }
      codigosVistos.add(celda.codigo);

      // Validar tipo de vehículo
      if (!Object.values(TipoVehiculo).includes(celda.tipoVehiculo)) {
        throw new ErrorDeValidacion(`Tipo de vehículo inválido: ${celda.tipoVehiculo}`);
      }

      // Validar zona
      if (!celda.zona || celda.zona.trim().length === 0) {
        throw new ErrorDeValidacion(`La zona es obligatoria para la celda ${celda.codigo}`);
      }

      // Validar precio
      if (!Number.isInteger(celda.precioBase) || celda.precioBase < 0) {
        throw new ErrorDeValidacion(`El precio base debe ser un entero no negativo para la celda ${celda.codigo}`);
      }
    }
  }

  private generarResumen(celdas: Celda[]): ConfigurarCeldasResultado['resumen'] {
    const porTipo: Record<TipoVehiculo, number> = {
      [TipoVehiculo.AUTO]: 0,
      [TipoVehiculo.MOTO]: 0,
      [TipoVehiculo.BICICLETA]: 0,
      [TipoVehiculo.DISCAPACITADOS]: 0,
    };

    const porZona: Record<string, number> = {};

    for (const celda of celdas) {
      porTipo[celda.tipoVehiculo]++;
      porZona[celda.zona] = (porZona[celda.zona] || 0) + 1;
    }

    return {
      total: celdas.length,
      porTipo,
      porZona,
    };
  }
}