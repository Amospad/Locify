import { Celda } from '../entities/Celda.js';

/** Puerto de salida para persistir y consultar celdas. */
export interface CeldaRepository {
  /** Guarda una celda (insertar o actualizar). */
  guardar(celda: Celda): Promise<void>;

  /** Guarda múltiples celdas en una transacción. */
  guardarMuchas(celdas: Celda[]): Promise<void>;

  /** Busca una celda por su ID. */
  buscarPorId(id: string): Promise<Celda | null>;

  /** Busca una celda por sedeId y código. */
  buscarPorSedeIdYCodigo(sedeId: string, codigo: string): Promise<Celda | null>;

  /** Busca celdas por sedeId. */
  buscarPorSedeId(sedeId: string): Promise<Celda[]>;

  /** Busca celdas por sedeId y estado. */
  buscarPorSedeIdYEstado(sedeId: string, estado: string): Promise<Celda[]>;

  /** Elimina una celda por ID. */
  eliminar(id: string): Promise<void>;

  /** Elimina todas las celdas de una sede. */
  eliminarPorSedeId(sedeId: string): Promise<void>;
}