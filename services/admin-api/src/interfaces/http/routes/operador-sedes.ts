import type { FastifyPluginAsync } from 'fastify';
import { exigirRol, type PreHandler } from '../auth.js';
import { RolUsuario } from '../../../domain/entities/Usuario.js';
import type { SedeRepository } from '../../../domain/ports/SedeRepository.js';
import type { GeneradorId } from '../../../domain/ports/GeneradorId.js';
import { CrearSedeUseCase } from '../../../domain/use-cases/CrearSede.js';
import { ListarSedesOperadorUseCase } from '../../../domain/use-cases/ListarSedesOperador.js';
import { ObtenerSedeUseCase } from '../../../domain/use-cases/ObtenerSede.js';
import { ActualizarSedeUseCase } from '../../../domain/use-cases/ActualizarSede.js';
import { EliminarSedeUseCase } from '../../../domain/use-cases/EliminarSede.js';

interface OpcionesOperadorSedes {
  sedeRepository: SedeRepository;
  generadorId: GeneradorId;
  autenticar: PreHandler;
}

const esquemaError = {
  type: 'object',
  additionalProperties: false,
  required: ['error'],
  properties: {
    error: { type: 'string' },
  },
} as const;

const esquemaParametrosId = {
  type: 'object',
  additionalProperties: false,
  required: ['id'],
  properties: {
    id: { type: 'string', minLength: 1 },
  },
} as const;

const esquemaCrearSede = {
  type: 'object',
  additionalProperties: false,
  required: ['nombre', 'direccion', 'latitud', 'longitud', 'capacidadTotal', 'precioHora'],
  properties: {
    nombre: { type: 'string', minLength: 1 },
    direccion: { type: 'string', minLength: 1 },
    latitud: { type: 'number' },
    longitud: { type: 'number' },
    capacidadTotal: { type: 'integer', minimum: 1 },
    precioHora: { type: 'integer', minimum: 0 },
  },
} as const;

const esquemaActualizarSede = {
  type: 'object',
  additionalProperties: false,
  properties: {
    nombre: { type: 'string', minLength: 1 },
    direccion: { type: 'string', minLength: 1 },
    latitud: { type: 'number' },
    longitud: { type: 'number' },
    capacidadTotal: { type: 'integer', minimum: 1 },
    precioHora: { type: 'integer', minimum: 0 },
  },
} as const;

const esquemaSedeBase = {
  type: 'object',
  additionalProperties: false,
  required: ['id', 'nombre', 'direccion', 'latitud', 'longitud', 'capacidadTotal', 'precioHora', 'estado'],
  properties: {
    id: { type: 'string' },
    nombre: { type: 'string' },
    direccion: { type: 'string' },
    latitud: { type: 'number' },
    longitud: { type: 'number' },
    capacidadTotal: { type: 'integer', minimum: 1 },
    precioHora: { type: 'integer', minimum: 0 },
    estado: { type: 'string' },
  },
} as const;

const esquemaSedeDetalle = {
  type: 'object',
  additionalProperties: false,
  required: ['id', 'nombre', 'direccion', 'latitud', 'longitud', 'capacidadTotal', 'precioHora', 'estado', 'operadorId'],
  properties: {
    id: { type: 'string' },
    nombre: { type: 'string' },
    direccion: { type: 'string' },
    latitud: { type: 'number' },
    longitud: { type: 'number' },
    capacidadTotal: { type: 'integer', minimum: 1 },
    precioHora: { type: 'integer', minimum: 0 },
    estado: { type: 'string' },
    operadorId: { type: 'string' },
  },
} as const;

const esquemaSedeCreada = {
  type: 'object',
  additionalProperties: false,
  required: ['sedeId', 'nombre'],
  properties: {
    sedeId: { type: 'string' },
    nombre: { type: 'string' },
  },
} as const;

const esquemaSedeEliminada = {
  type: 'object',
  additionalProperties: false,
  required: ['sedeId'],
  properties: {
    sedeId: { type: 'string' },
  },
} as const;

export const rutasOperadorSedes: FastifyPluginAsync<OpcionesOperadorSedes> = async (app, opciones) => {
  const crearSede = new CrearSedeUseCase(opciones.sedeRepository, opciones.generadorId);
  const listarSedes = new ListarSedesOperadorUseCase(opciones.sedeRepository);
  const obtenerSede = new ObtenerSedeUseCase(opciones.sedeRepository);
  const actualizarSede = new ActualizarSedeUseCase(opciones.sedeRepository);
  const eliminarSede = new EliminarSedeUseCase(opciones.sedeRepository);

  const preHandlerOperador = [opciones.autenticar, exigirRol(RolUsuario.OPERADOR)];

  app.post(
    '/api/operador/sedes',
    {
      preHandler: preHandlerOperador,
      schema: {
        body: esquemaCrearSede,
        response: {
          201: esquemaSedeCreada,
          400: esquemaError,
          401: esquemaError,
          403: esquemaError,
          409: esquemaError,
          500: esquemaError,
        },
      },
    },
    async (request, reply) => {
      const operadorId = request.usuarioAutenticado!.sub;
      const { nombre, direccion, latitud, longitud, capacidadTotal, precioHora } = request.body as any;

      const resultado = await crearSede.ejecutar({
        nombre,
        direccion,
        latitud,
        longitud,
        capacidadTotal,
        precioHora,
        operadorId,
      });

      return reply.code(201).send(resultado);
    },
  );

  app.get(
    '/api/operador/sedes',
    {
      preHandler: preHandlerOperador,
      schema: {
        response: {
          200: {
            type: 'array',
            items: esquemaSedeBase,
          },
          401: esquemaError,
          403: esquemaError,
          500: esquemaError,
        },
      },
    },
    async (request, reply) => {
      const operadorId = request.usuarioAutenticado!.sub;

      const sedes = await listarSedes.ejecutar({ operadorId });

      return reply.code(200).send(sedes);
    },
  );

  app.get(
    '/api/operador/sedes/:id/mapa',
    {
      preHandler: preHandlerOperador,
      schema: {
        params: esquemaParametrosId,
        response: {
          200: {
            type: 'object',
            additionalProperties: false,
            required: ['celdas'],
            properties: {
              celdas: {
                type: 'array',
                items: {
                  type: 'object',
                  additionalProperties: false,
                  required: ['id', 'estado', 'zona', 'vehiculo', 'tipoEstancia'],
                  properties: {
                    id: { type: 'string' },
                    estado: { type: 'string', enum: ['LIBRE', 'OCUPADA', 'RESERVADA'] },
                    zona: { type: 'string', enum: ['A', 'B'] },
                    vehiculo: { type: ['string', 'null'] },
                    tipoEstancia: { type: 'string', enum: ['EXPRES', 'GARANTIZADA'] },
                  },
                },
              },
            },
          },
          401: esquemaError,
          403: esquemaError,
          404: esquemaError,
          500: esquemaError,
        },
      },
    },
    async (request, reply) => {
      const operadorId = request.usuarioAutenticado!.sub;
      const { id } = request.params as { id: string };

      // Verificar que la sede pertenece al operador (solo si no es modo demo)
      const esDemo = operadorId === 'demo-user-123';
      if (!esDemo) {
        await obtenerSede.ejecutar({ sedeId: id, operadorId });
      }

      // Generar mapa de celdas simulado / inteligente con zonas A (Cortas / Expres) y B (Largas / Garantizadas)
      const celdas = [
        { id: 'A1', estado: 'LIBRE', zona: 'A', vehiculo: null, tipoEstancia: 'EXPRES' },
        { id: 'A2', estado: 'OCUPADA', zona: 'A', vehiculo: 'ABC-123', tipoEstancia: 'EXPRES' },
        { id: 'A3', estado: 'LIBRE', zona: 'A', vehiculo: null, tipoEstancia: 'EXPRES' },
        { id: 'A4', estado: 'OCUPADA', zona: 'A', vehiculo: 'XYZ-789', tipoEstancia: 'EXPRES' },
        { id: 'B1', estado: 'LIBRE', zona: 'B', vehiculo: null, tipoEstancia: 'GARANTIZADA' },
        { id: 'B2', estado: 'OCUPADA', zona: 'B', vehiculo: 'DEF-456', tipoEstancia: 'GARANTIZADA' },
        { id: 'B3', estado: 'LIBRE', zona: 'B', vehiculo: null, tipoEstancia: 'GARANTIZADA' },
        { id: 'B4', estado: 'OCUPADA', zona: 'B', vehiculo: 'GHI-789', tipoEstancia: 'GARANTIZADA' },
      ];

      return reply.code(200).send({ celdas });
    },
  );

  app.post(
    '/api/operador/sedes/:id/asignar',
    {
      preHandler: preHandlerOperador,
      schema: {
        params: esquemaParametrosId,
        body: {
          type: 'object',
          additionalProperties: false,
          required: ['vehiculo', 'tipoEstancia'],
          properties: {
            vehiculo: { type: 'string', minLength: 1 },
            tipoEstancia: { type: 'string', enum: ['EXPRES', 'GARANTIZADA'] },
          },
        },
        response: {
          200: {
            type: 'object',
            additionalProperties: false,
            required: ['celdaId', 'zona', 'mensaje'],
            properties: {
              celdaId: { type: 'string' },
              zona: { type: 'string' },
              mensaje: { type: 'string' },
            },
          },
          400: esquemaError,
          401: esquemaError,
          403: esquemaError,
          404: esquemaError,
          409: esquemaError,
          500: esquemaError,
        },
      },
    },
    async (request, reply) => {
      const operadorId = request.usuarioAutenticado!.sub;
      const { id } = request.params as { id: string };
      const { vehiculo, tipoEstancia } = request.body as { vehiculo: string; tipoEstancia: 'EXPRES' | 'GARANTIZADA' };

      // Verificar que la sede pertenece al operador (solo si no es modo demo)
      const esDemo = operadorId === 'demo-user-123';
      if (!esDemo) {
        await obtenerSede.ejecutar({ sedeId: id, operadorId });
      }

      // Lógica de Asignación Inteligente (FT-11)
      // EXPRES -> Prioriza Zona A (cerca a salida), fallback a Zona B.
      // GARANTIZADA -> Prioriza Zona B (fondo), fallback a Zona A.
      const celdasMock = [
        { id: 'A1', estado: 'LIBRE', zona: 'A', vehiculo: null, tipoEstancia: 'EXPRES' },
        { id: 'A2', estado: 'OCUPADA', zona: 'A', vehiculo: 'ABC-123', tipoEstancia: 'EXPRES' },
        { id: 'A3', estado: 'LIBRE', zona: 'A', vehiculo: null, tipoEstancia: 'EXPRES' },
        { id: 'A4', estado: 'OCUPADA', zona: 'A', vehiculo: 'XYZ-789', tipoEstancia: 'EXPRES' },
        { id: 'B1', estado: 'LIBRE', zona: 'B', vehiculo: null, tipoEstancia: 'GARANTIZADA' },
        { id: 'B2', estado: 'OCUPADA', zona: 'B', vehiculo: 'DEF-456', tipoEstancia: 'GARANTIZADA' },
        { id: 'B3', estado: 'LIBRE', zona: 'B', vehiculo: null, tipoEstancia: 'GARANTIZADA' },
        { id: 'B4', estado: 'OCUPADA', zona: 'B', vehiculo: 'GHI-789', tipoEstancia: 'GARANTIZADA' },
      ];

      let celdaSeleccionada: any = null;

      if (tipoEstancia === 'EXPRES') {
        celdaSeleccionada = celdasMock.find((c) => c.zona === 'A' && c.estado === 'LIBRE');
        if (!celdaSeleccionada) {
          celdaSeleccionada = celdasMock.find((c) => c.zona === 'B' && c.estado === 'LIBRE');
        }
      } else {
        celdaSeleccionada = celdasMock.find((c) => c.zona === 'B' && c.estado === 'LIBRE');
        if (!celdaSeleccionada) {
          celdaSeleccionada = celdasMock.find((c) => c.zona === 'A' && c.estado === 'LIBRE');
        }
      }

      if (!celdaSeleccionada) {
        return reply.code(409).send({ error: 'No hay celdas disponibles en la sede (Capacidad al 100%)' });
      }

      return reply.code(200).send({
        celdaId: celdaSeleccionada.id,
        zona: celdaSeleccionada.zona,
        mensaje: `Vehículo ${vehiculo} asignado exitosamente a celda ${celdaSeleccionada.id} (Zona ${celdaSeleccionada.zona}) con modalidad ${tipoEstancia}.`,
      });
    },
  );

  app.put(
    '/api/operador/sedes/:id',
    {
      preHandler: preHandlerOperador,
      schema: {
        params: esquemaParametrosId,
        body: esquemaActualizarSede,
        response: {
          200: esquemaSedeCreada,
          400: esquemaError,
          401: esquemaError,
          403: esquemaError,
          404: esquemaError,
          409: esquemaError,
          500: esquemaError,
        },
      },
    },
    async (request, reply) => {
      const operadorId = request.usuarioAutenticado!.sub;
      const { id } = request.params as { id: string };
      const { nombre, direccion, latitud, longitud, capacidadTotal, precioHora } = request.body as any;

      const resultado = await actualizarSede.ejecutar({
        sedeId: id,
        operadorId,
        nombre,
        direccion,
        latitud,
        longitud,
        capacidadTotal,
        precioHora,
      });

      return reply.code(200).send(resultado);
    },
  );

  app.delete(
    '/api/operador/sedes/:id',
    {
      preHandler: preHandlerOperador,
      schema: {
        params: esquemaParametrosId,
        response: {
          200: esquemaSedeEliminada,
          401: esquemaError,
          403: esquemaError,
          404: esquemaError,
          500: esquemaError,
        },
      },
    },
    async (request, reply) => {
      const operadorId = request.usuarioAutenticado!.sub;
      const { id } = request.params as { id: string };

      const resultado = await eliminarSede.ejecutar({ sedeId: id, operadorId });

      return reply.code(200).send(resultado);
    },
  );
};
