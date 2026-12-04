import { ErrorDeValidacion } from '../errors/ErrorDeValidacion.js';

export enum TipoVehiculo {
  AUTO = 'AUTO',
  MOTO = 'MOTO',
  BICICLETA = 'BICICLETA',
  DISCAPACITADOS = 'DISCAPACITADOS',
}

export enum EstadoCelda {
  LIBRE = 'LIBRE',
  OCUPADA = 'OCUPADA',
  RESERVADA = 'RESERVADA',
  MANTENIMIENTO = 'MANTENIMIENTO',
}

export interface CeldaProps {
  id: string;
  codigo: string;
  tipoVehiculo: TipoVehiculo;
  estado: EstadoCelda;
  zona: string;
  nivel: string | null;
  precioBase: number;
  sedeId: string;
}

const LONGITUD_MAXIMA_CODIGO = 10;
const LONGITUD_MAXIMA_ZONA = 20;
const LONGITUD_MAXIMA_NIVEL = 20;

export class Celda {
  private constructor(private props: CeldaProps) {}

  // Getters
  get id() { return this.props.id; }
  get codigo() { return this.props.codigo; }
  get tipoVehiculo() { return this.props.tipoVehiculo; }
  get estado() { return this.props.estado; }
  get zona() { return this.props.zona; }
  get nivel() { return this.props.nivel; }
  get precioBase() { return this.props.precioBase; }
  get sedeId() { return this.props.sedeId; }

  // Fábrica estática
  public static crear(props: CeldaProps): Celda {
    const codigo = Celda.validarCodigo(props.codigo);
    const zona = Celda.validarZona(props.zona);
    const nivel = props.nivel ? Celda.validarNivel(props.nivel) : null;

    if (props.id.trim().length === 0) {
      throw new Error('El id es obligatorio');
    }

    if (!Object.values(TipoVehiculo).includes(props.tipoVehiculo)) {
      throw new ErrorDeValidacion(`Tipo de vehículo inválido: ${props.tipoVehiculo}`);
    }

    if (!Object.values(EstadoCelda).includes(props.estado)) {
      throw new ErrorDeValidacion(`Estado de celda inválido: ${props.estado}`);
    }

    if (!Number.isInteger(props.precioBase) || props.precioBase < 0) {
      throw new ErrorDeValidacion('El precio base debe ser un entero no negativo');
    }

    if (props.sedeId.trim().length === 0) {
      throw new ErrorDeValidacion('El sedeId es obligatorio');
    }

    return new Celda({
      ...props,
      codigo,
      zona,
      nivel,
      estado: props.estado ?? EstadoCelda.LIBRE,
    });
  }

  public static validarCodigo(codigo: string): string {
    const recortado = codigo.trim().toUpperCase();
    if (recortado.length === 0 || recortado.length > LONGITUD_MAXIMA_CODIGO) {
      throw new ErrorDeValidacion(
        `El código de la celda debe tener entre 1 y ${LONGITUD_MAXIMA_CODIGO} caracteres`,
      );
    }
    return recortado;
  }

  public static validarZona(zona: string): string {
    const recortada = zona.trim().toUpperCase();
    if (recortada.length === 0 || recortada.length > LONGITUD_MAXIMA_ZONA) {
      throw new ErrorDeValidacion(
        `La zona debe tener entre 1 y ${LONGITUD_MAXIMA_ZONA} caracteres`,
      );
    }
    return recortada;
  }

  public static validarNivel(nivel: string): string {
    const recortado = nivel.trim();
    if (recortado.length === 0 || recortado.length > LONGITUD_MAXIMA_NIVEL) {
      throw new ErrorDeValidacion(
        `El nivel debe tener entre 1 y ${LONGITUD_MAXIMA_NIVEL} caracteres`,
      );
    }
    return recortado;
  }

  // Métodos de dominio
  public ocupar(): void {
    if (this.props.estado === EstadoCelda.MANTENIMIENTO) {
      throw new ErrorDeValidacion('No se puede ocupar una celda en mantenimiento');
    }
    this.props.estado = EstadoCelda.OCUPADA;
  }

  public liberar(): void {
    if (this.props.estado === EstadoCelda.MANTENIMIENTO) {
      throw new ErrorDeValidacion('No se puede liberar una celda en mantenimiento');
    }
    this.props.estado = EstadoCelda.LIBRE;
  }

  public reservar(): void {
    if (this.props.estado !== EstadoCelda.LIBRE) {
      throw new ErrorDeValidacion('Solo se puede reservar una celda libre');
    }
    this.props.estado = EstadoCelda.RESERVADA;
  }

  public ponerEnMantenimiento(): void {
    if (this.props.estado === EstadoCelda.OCUPADA) {
      throw new ErrorDeValidacion('No se puede poner en mantenimiento una celda ocupada');
    }
    this.props.estado = EstadoCelda.MANTENIMIENTO;
  }

  public sacarDeMantenimiento(): void {
    if (this.props.estado !== EstadoCelda.MANTENIMIENTO) {
      throw new ErrorDeValidacion('La celda no está en mantenimiento');
    }
    this.props.estado = EstadoCelda.LIBRE;
  }

  public actualizarPrecioBase(nuevoPrecio: number): void {
    if (!Number.isInteger(nuevoPrecio) || nuevoPrecio < 0) {
      throw new ErrorDeValidacion('El precio base debe ser un entero no negativo');
    }
    this.props.precioBase = nuevoPrecio;
  }

  // Rehidrata desde persistencia (no revalida)
  public static reconstituir(props: CeldaProps): Celda {
    return new Celda({ ...props });
  }
}