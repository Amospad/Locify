import type { FastifyPluginAsync } from 'fastify';
import { exigirRol, type PreHandler } from '../auth.js';
import { RolUsuario } from '../../../domain/entities/Usuario.js';
import type { CeldaRepository } from '../../../domain/ports/CeldaRepository.js';
import type { SedeRepository } from '../../../domain/ports/SedeRepository.js';
import type { GeneradorId } from '../../../domain/ports/GeneradorId.js';
import { ConfigurarCeldasUseCase } from '../../../domain/use-cases/ConfigurarCeldas.js';
import { ListarCeldasSedeUseCase } from '../../../domain/use-cases/ListarCeldasSede.js';
import { ObtenerCeldaUseCase } from '../../../domain/use-cases/ObtenerCelda.js';
import { ActualizarCeldaUseCase } from '../../../domain/use-cases/ActualizarCelda.js';
import { EliminarCeldaUseCase } from '../../../domain/use-cases/EliminarCelda.js';

interface OpcionesOperadorCeldas {
  celdaRepository: CeldaRepository;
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

const esquemaCeldaDTO = {
  type: 'object',
  additionalProperties: false,
  required: ['codigo', 'tipoVehiculo', 'zona', 'precioBase'],
  properties: {
    codigo: { type: 'string', minLength: 1, maxLength: 10 },
    tipoVehiculo: { type: 'string', enum: ['AUTO', 'MOTO', 'BICICLETA', 'DISCAPACITADOS'] },
    zona: { type: 'string', minLength: 1, maxLength: 20 },
    nivel: { type: ['string', 'null'], maxLength: 20 },
    precioBase: { type: 'integer', minimum: 0 },
    estado: { type: 'string', enum: ['LIBRE', 'OCUPADA', 'RESERVADA', 'MANTENIMIENTO'] },
  },
} as const;

const esquemaConfigurarCeldas = {
  type: 'object',
  additionalProperties: false,
  required: ['celdas'],
  properties: {
    celdas: {
      type: 'array',
      minItems: 1,
      maxItems: 500,
      items: esquemaCeldaDTO,
    },
  },
} as const;

const esquemaCeldaResultado = {
  type: 'object',
  additionalProperties: false,
  required: ['id', 'codigo', 'tipoVehiculo', 'estado', 'zona', 'nivel', 'precioBase'],
  properties: {
    id: { type: 'string' },
    codigo: { type: 'string' },
    tipoVehiculo: { type: 'string', enum: ['AUTO', 'MOTO', 'BICICLETA', 'DISCAPACITADOS'] },
    estado: { type: 'string', enum: ['LIBRE', 'OCUPADA', 'RESERVADA', 'MANTENIMIENTO'] },
    zona: { type: 'string' },
    nivel: { type: ['string', 'null'] },
    precioBase: { type: 'integer', minimum: 0 },
  },
} as const;

const esquemaConfigurarCeldasResultado = {
  type: 'object',
  additionalProperties: false,
  required: ['celdas', 'resumen'],
  properties: {
    celdas: {
      type: 'array',
      items: esquemaCeldaResultado,
    },
    resumen: {
      type: 'object',
      additionalProperties: false,
      required: ['total', 'porTipo', 'porZona'],
      properties: {
        total: { type: 'integer', minimum: 0 },
        porTipo: {
          type: 'object',
          additionalProperties: false,
          required: ['AUTO', 'MOTO', 'BICICLETA', 'DISCAPACITADOS'],
          properties: {
            AUTO: { type: 'integer', minimum: 0 },
            MOTO: { type: 'integer', minimum: 0 },
            BICICLETA: { type: 'integer', minimum: 0 },
            DISCAPACITADOS: { type: 'integer', minimum: 0 },
          },
        },
        porZona: {
          type: 'object',
          additionalProperties: { type: 'integer', minimum: 0 },
        },
      },
    },
  },
} as const;

const esquemaCeldaDetalle = {
  type: 'object',
  additionalProperties: false,
  required: ['id', 'codigo', 'tipoVehiculo', 'estado', 'zona', 'nivel', 'precioBase', 'sedeId'],
  properties: {
    id: { type: 'string' },
    codigo: { type: 'string' },
    tipoVehiculo: { type: 'string', enum: ['AUTO', 'MOTO', 'BICICLETA', 'DISCAPACITADOS'] },
    estado: { type: 'string', enum: ['LIBRE', 'OCUPADA', 'RESERVADA', 'MANTENIMIENTO'] },
    zona: { type: 'string' },
    nivel: { type: ['string', 'null'] },
    precioBase: { type: 'integer', minimum: 0 },
    sedeId: { type: 'string' },
  },
} as const;

const esquemaActualizarCelda = {
  type: 'object',
  additionalProperties: false,
  properties: {
    tipoVehiculo: { type: 'string', enum: ['AUTO', 'MOTO', 'BICICLETA', 'DISCAPACITADOS'] },
    zona: { type: 'string', minLength: 1, maxLength: 20 },
    nivel: { type: ['string', 'null'], maxLength: 20 },
    precioBase: { type: 'integer', minimum: 0 },
    estado: { type: 'string', enum: ['LIBRE', 'OCUPADA', 'RESERVADA', 'MANTENIMIENTO'] },
  },
} as const;

export const rutasOperadorCeldas: FastifyPluginAsync<OpcionesOperadorCeldas> = async (app, opciones) => {
  const configurarCeldas = new ConfigurarCeldasUseCase(opciones.celdaRepository, opciones.generadorId);
  const listarCeldas = new ListarCeldasSedeUseCase(opciones.celdaRepository);
  const obtenerCelda = new ObtenerCeldaUseCase(opciones.celdaRepository);
  const actualizarCelda = new ActualizarCeldaUseCase(opciones.celdaRepository);
  const eliminarCelda = new EliminarCeldaUseCase(opciones.celdaRepository);

  const preHandlerOperador = [opciones.autenticar, exigirRol(RolUsuario.OPERADOR)];

  // POST /api/operador/sedes/:id/celdas/configurar - Configurar celdas masivamente (CSV)
  app.post(
    '/api/operador/sedes/:id/celdas/configurar',
    {
      preHandler: preHandlerOperador,
      schema: {
        params: esquemaParametrosId,
        body: esquemaConfigurarCeldas,
        response: {
          200: esquemaConfigurarCeldasResultado,
          400: esquemaError,
          401: esquemaError,
          403: esquemaError,
          404: esquemaError,
          500: esquemaError,
        },
      },
    },
    async (request, reply) => {
      const operadorId = request.usuarioAutenticado!.sub;
      const { id: sedeId } = request.params as { id: string };
      const { celdas } = request.body as { celdas: any[] };

      // Verificar que la sede pertenece al operador (solo si no es modo demo)
      const esDemo = operadorId === 'demo-user-123';
      if (!esDemo) {
        await opciones.sedeRepository.buscarPorId(sedeId);
        // TODO: Verificar ownership cuando se implemente SedeRepository.buscarPorId con operadorId
      }

      const resultado = await configurarCeldas.ejecutar({
        sedeId,
        operadorId,
        celdas,
      });

      return reply.code(200).send(resultado);
    },
  );

  // GET /api/operador/sedes/:id/celdas - Listar celdas de una sede
  app.get(
    '/api/operador/sedes/:id/celdas',
    {
      preHandler: preHandlerOperador,
      schema: {
        params: esquemaParametrosId,
        querystring: {
          type: 'object',
          additionalProperties: false,
          properties: {
            estado: { type: 'string', enum: ['LIBRE', 'OCUPADA', 'RESERVADA', 'MANTENIMIENTO'] },
          },
        },
        response: {
          200: {
            type: 'array',
            items: esquemaCeldaResultado,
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
      const { id: sedeId } = request.params as { id: string };
      const { estado } = request.query as { estado?: string };

      // Verificar que la sede pertenece al operador (solo si no es modo demo)
      const esDemo = operadorId === 'demo-user-123';
      if (!esDemo) {
        await opciones.sedeRepository.buscarPorId(sedeId);
      }

      const celdas = await listarCeldas.ejecutar({
        sedeId,
        operadorId,
        estado,
      });

      return reply.code(200).send(celdas);
    },
  );

  // GET /api/operador/celdas/:id - Obtener una celda específica
  app.get(
    '/api/operador/celdas/:id',
    {
      preHandler: preHandlerOperador,
      schema: {
        params: esquemaParametrosId,
        response: {
          200: esquemaCeldaDetalle,
          401: esquemaError,
          403: esquemaError,
          404: esquemaError,
          500: esquemaError,
        },
      },
    },
    async (request, reply) => {
      const operadorId = request.usuarioAutenticado!.sub;
      const { id: celdaId } = request.params as { id: string };

      const celda = await obtenerCelda.ejecutar({
        celdaId,
        operadorId,
      });

      return reply.code(200).send(celda);
    },
  );

  // PUT /api/operador/celdas/:id - Actualizar una celda
  app.put(
    '/api/operador/celdas/:id',
    {
      preHandler: preHandlerOperador,
      schema: {
        params: esquemaParametrosId,
        body: esquemaActualizarCelda,
        response: {
          200: esquemaCeldaResultado,
          400: esquemaError,
          401: esquemaError,
          403: esquemaError,
          404: esquemaError,
          500: esquemaError,
        },
      },
    },
    async (request, reply) => {
      const operadorId = request.usuarioAutenticado!.sub;
      const { id: celdaId } = request.params as { id: string };
      const body = request.body as any;

      const celda = await actualizarCelda.ejecutar({
        celdaId,
        operadorId,
        ...body,
      });

      return reply.code(200).send(celda);
    },
  );

  // DELETE /api/operador/celdas/:id - Eliminar una celda
  app.delete(
    '/api/operador/celdas/:id',
    {
      preHandler: preHandlerOperador,
      schema: {
        params: esquemaParametrosId,
        response: {
          200: {
            type: 'object',
            additionalProperties: false,
            required: ['celdaId'],
            properties: {
              celdaId: { type: 'string' },
            },
          },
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
      const { id: celdaId } = request.params as { id: string };

      const resultado = await eliminarCelda.ejecutar({
        celdaId,
        operadorId,
      });

      return reply.code(200).send(resultado);
    },
  );
};