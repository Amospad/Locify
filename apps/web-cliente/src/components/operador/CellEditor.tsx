'use client';

import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import {
  listarCeldasSede,
  configurarCeldasSede,
  actualizarCelda,
  eliminarCelda,
  type CeldaDTO,
  type ConfigurarCeldasPayload,
} from '@/lib/api';

export type TipoVehiculo = 'AUTO' | 'MOTO' | 'BICICLETA' | 'DISCAPACITADOS';
export type EstadoCelda = 'LIBRE' | 'OCUPADA' | 'RESERVADA' | 'MANTENIMIENTO';

export interface CeldaEditada {
  id?: string;
  codigo: string;
  tipoVehiculo: TipoVehiculo;
  estado?: EstadoCelda;
  zona: string;
  nivel?: string | null;
  precioBase: number;
  sedeId?: string;
}

const TIPOS_VEHICULO: Record<TipoVehiculo, { label: string; color: string; icon: string }> = {
  AUTO: { label: 'Auto', color: 'bg-blue-500', icon: '🚗' },
  MOTO: { label: 'Moto', color: 'bg-green-500', icon: '🏍️' },
  BICICLETA: { label: 'Bicicleta', color: 'bg-yellow-500', icon: '🚲' },
  DISCAPACITADOS: { label: 'Discapacitados', color: 'bg-purple-500', icon: '♿' },
};

const ESTADOS_CELDA: Record<EstadoCelda, { label: string; color: string }> = {
  LIBRE: { label: 'Libre', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
  OCUPADA: { label: 'Ocupada', color: 'bg-red-100 text-red-700 border-red-200' },
  RESERVADA: { label: 'Reservada', color: 'bg-blue-100 text-blue-700 border-blue-200' },
  MANTENIMIENTO: { label: 'Mantenimiento', color: 'bg-gray-100 text-gray-700 border-gray-200' },
};

interface CellEditorProps {
  sedeId: string;
  nombreSede: string;
  onClose: () => void;
}

export default function CellEditor({ sedeId, nombreSede, onClose }: CellEditorProps) {
  const [celdas, setCeldas] = useState<CeldaEditada[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [modo, setModo] = useState<'grid' | 'csv'>('grid');
  const [csvText, setCsvText] = useState('');
  const [draggedCell, setDraggedCell] = useState<CeldaEditada | null>(null);
  const [selectedCell, setSelectedCell] = useState<CeldaEditada | null>(null);
  const [showCellModal, setShowCellModal] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);

  // Cargar celdas existentes al montar
  useEffect(() => {
    let mounted = true;
    const fetchCeldas = async () => {
      try {
        if (mounted) setLoading(true);
        const data = await listarCeldasSede(sedeId);
        if (mounted) {
          setCeldas(
            data.map((c) => ({
              id: c.id,
              codigo: c.codigo,
              tipoVehiculo: c.tipoVehiculo,
              estado: c.estado,
              zona: c.zona,
              nivel: c.nivel,
              precioBase: c.precioBase,
              sedeId: c.sedeId,
            }))
          );
        }
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Error al cargar celdas');
          // Fallback a datos de ejemplo si falla
          setCeldas([
            { codigo: 'A01', tipoVehiculo: 'AUTO', zona: 'A', nivel: '1', precioBase: 5000 },
            { codigo: 'A02', tipoVehiculo: 'AUTO', zona: 'A', nivel: '1', precioBase: 5000 },
            { codigo: 'A03', tipoVehiculo: 'MOTO', zona: 'A', nivel: '1', precioBase: 2500 },
            { codigo: 'B01', tipoVehiculo: 'AUTO', zona: 'B', nivel: '1', precioBase: 4000 },
            { codigo: 'B02', tipoVehiculo: 'BICICLETA', zona: 'B', nivel: '1', precioBase: 1500 },
            { codigo: 'C01', tipoVehiculo: 'DISCAPACITADOS', zona: 'C', nivel: '1', precioBase: 5000 },
          ]);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    fetchCeldas();
    return () => { mounted = false; };
  }, [sedeId]);

  // Parsear CSV
  const parsearCSV = useCallback((texto: string): { celdas: CeldaDTO[]; errores: string[] } => {
    const lineas = texto.trim().split('\n');
    if (lineas.length < 2) return { celdas: [], errores: ['El CSV debe tener al menos una fila de datos'] };

    const headers = lineas[0].split(',').map((h) => h.trim().toLowerCase());
    const requiredHeaders = ['codigo', 'tipo_vehiculo', 'zona', 'precio_base'];
    const faltantes = requiredHeaders.filter((h) => !headers.includes(h));
    if (faltantes.length > 0) {
      return { celdas: [], errores: [`Faltan columnas requeridas: ${faltantes.join(', ')}`] };
    }

    const celdas: CeldaDTO[] = [];
    const errores: string[] = [];
    const codigosVistos = new Set<string>();

    for (let i = 1; i < lineas.length; i++) {
      const valores = lineas[i].split(',').map((v) => v.trim());
      if (valores.length < headers.length) {
        errores.push(`Fila ${i + 1}: número incorrecto de columnas`);
        continue;
      }

      const fila: Record<string, string> = {};
      headers.forEach((h, idx) => (fila[h] = valores[idx]));

      // Validaciones
      const codigo = fila.codigo?.toUpperCase();
      if (!codigo) {
        errores.push(`Fila ${i + 1}: código obligatorio`);
        continue;
      }
      if (codigosVistos.has(codigo)) {
        errores.push(`Fila ${i + 1}: código duplicado "${codigo}"`);
        continue;
      }
      codigosVistos.add(codigo);

      const tipoVehiculo = fila.tipo_vehiculo?.toUpperCase() as TipoVehiculo;
      if (!['AUTO', 'MOTO', 'BICICLETA', 'DISCAPACITADOS'].includes(tipoVehiculo)) {
        errores.push(`Fila ${i + 1}: tipo_vehiculo inválido "${fila.tipo_vehiculo}" (use: AUTO, MOTO, BICICLETA, DISCAPACITADOS)`);
        continue;
      }

      const zona = fila.zona?.toUpperCase();
      if (!zona) {
        errores.push(`Fila ${i + 1}: zona obligatoria`);
        continue;
      }

      const precioBase = parseInt(fila.precio_base, 10);
      if (isNaN(precioBase) || precioBase < 0) {
        errores.push(`Fila ${i + 1}: precio_base debe ser un entero no negativo`);
        continue;
      }

      const nivel = fila.nivel?.trim() || undefined;

      celdas.push({ codigo, tipoVehiculo, zona, nivel, precioBase });
    }

    return { celdas, errores };
  }, []);

  // Actualizar preview CSV al cambiar texto - usar estado derivado para evitar setState en efecto
  const csvPreview = useMemo(() => {
    if (!csvText.trim()) return null;
    const { celdas } = parsearCSV(csvText);
    return celdas.length > 0 ? celdas : null;
  }, [csvText, parsearCSV]);

  const csvErrors = useMemo(() => {
    if (!csvText.trim()) return [];
    const { errores } = parsearCSV(csvText);
    return errores;
  }, [csvText, parsearCSV]);

  // Generar CSV de ejemplo
  const generarCSVejemplo = () => {
    const ejemplo = `codigo,tipo_vehiculo,zona,nivel,precio_base
A01,AUTO,A,1,5000
A02,AUTO,A,1,5000
A03,MOTO,A,1,2500
B01,AUTO,B,1,4000
B02,BICICLETA,B,1,1500
C01,DISCAPACITADOS,C,1,5000`;
    setCsvText(ejemplo);
  };

  // Convertir CeldaEditada a CeldaDTO (nivel: null -> undefined)
  const aCeldaDTO = (celda: CeldaEditada): CeldaDTO => ({
    codigo: celda.codigo,
    tipoVehiculo: celda.tipoVehiculo,
    zona: celda.zona,
    nivel: celda.nivel ?? undefined,
    precioBase: celda.precioBase,
    estado: celda.estado,
  });

  // Guardar celdas (manual + CSV)
  const guardarCeldas = async () => {
    const celdasAGuardar = modo === 'csv' && csvPreview ? csvPreview : celdas.map(aCeldaDTO);
    if (celdasAGuardar.length === 0) {
      setError('No hay celdas para guardar');
      return;
    }

    try {
      setSaving(true);
      setError(null);
      const payload: ConfigurarCeldasPayload = { celdas: celdasAGuardar };
      await configurarCeldasSede(sedeId, payload);
      setSuccess('Celdas guardadas correctamente');
      setTimeout(() => setSuccess(null), 3000);
      // Recargar celdas después de guardar
      try {
        const data = await listarCeldasSede(sedeId);
        setCeldas(
          data.map((c) => ({
            id: c.id,
            codigo: c.codigo,
            tipoVehiculo: c.tipoVehiculo,
            estado: c.estado,
            zona: c.zona,
            nivel: c.nivel,
            precioBase: c.precioBase,
            sedeId: c.sedeId,
          }))
        );
      } catch {
        // Ignorar error de recarga, los datos locales ya están actualizados
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar celdas');
    } finally {
      setSaving(false);
    }
  };

  // Agregar celda vacía en modo grid
  const agregarCelda = () => {
    const zonas = ['A', 'B', 'C', 'D', 'E'];
    const zonaSiguiente = zonas[celdas.length % zonas.length];
    const numZona = celdas.filter((c) => c.zona === zonaSiguiente).length + 1;
    const codigo = `${zonaSiguiente}${numZona.toString().padStart(2, '0')}`;

    const nuevaCelda: CeldaEditada = {
      codigo,
      tipoVehiculo: 'AUTO',
      zona: zonaSiguiente,
      nivel: '1',
      precioBase: 5000,
    };

    setCeldas((prev) => [...prev, nuevaCelda]);
  };

  // Eliminar celda
  const handleEliminarCelda = async (celda: CeldaEditada) => {
    if (celda.id && !confirm(`¿Eliminar celda ${celda.codigo}?`)) return;

    try {
      if (celda.id) {
        await eliminarCelda(celda.id);
      }
      setCeldas((prev) => prev.filter((c) => c !== celda));
      setSuccess('Celda eliminada');
      setTimeout(() => setSuccess(null), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar celda');
    }
  };

  // Editar celda individual
  const handleActualizarCelda = async (celdaEditada: CeldaEditada) => {
    try {
      if (celdaEditada.id) {
        await actualizarCelda(celdaEditada.id!, aCeldaDTO({ ...celdaEditada, id: undefined }));
      }
      setCeldas((prev) =>
        prev.map((c) => (c === selectedCell ? celdaEditada : c))
      );
      setShowCellModal(false);
      setSelectedCell(null);
      setSuccess('Celda actualizada');
      setTimeout(() => setSuccess(null), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar celda');
    }
  };

  // Abrir modal de edición
  const abrirEdicion = (celda: CeldaEditada) => {
    setSelectedCell(celda);
    setShowCellModal(true);
  };

  // Drag and drop handlers
  const handleDragStart = (e: React.DragEvent, celda: CeldaEditada) => {
    setDraggedCell(celda);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, targetCelda: CeldaEditada) => {
    e.preventDefault();
    if (!draggedCell || draggedCell === targetCelda) return;

    setCeldas((prev) => {
      const arrastradaIdx = prev.indexOf(draggedCell);
      const objetivoIdx = prev.indexOf(targetCelda);
      if (arrastradaIdx === -1 || objetivoIdx === -1) return prev;

      const nuevo = [...prev];
      const [removida] = nuevo.splice(arrastradaIdx, 1);
      nuevo.splice(objetivoIdx, 0, removida);
      return nuevo;
    });
    setDraggedCell(null);
  };

  const handleDragEnd = () => setDraggedCell(null);

  // Exportar CSV actual
  const exportarCSV = () => {
    const headers = 'codigo,tipo_vehiculo,zona,nivel,precio_base\n';
    const filas = celdas
      .map(
        (c) =>
          `${c.codigo},${c.tipoVehiculo},${c.zona},${c.nivel || ''},${c.precioBase}`
      )
      .join('\n');
    const blob = new Blob([headers + filas], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `celdas-${nombreSede}-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Resumen por tipo y zona
  const resumenPorTipo = celdas.reduce((acc, c) => {
    acc[c.tipoVehiculo] = (acc[c.tipoVehiculo] || 0) + 1;
    return acc;
  }, {} as Record<TipoVehiculo, number>);

  const resumenPorZona = celdas.reduce((acc, c) => {
    acc[c.zona] = (acc[c.zona] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-azul-acero border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-grafito">Editor de Celdas</h1>
          <p className="text-grafito/60">Sede: {nombreSede}</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={exportarCSV}
            className="px-4 py-2 bg-gray-100 text-grafito rounded-lg hover:bg-gray-200 transition font-medium"
          >
            Exportar CSV
          </button>
          <button
            onClick={guardarCeldas}
            disabled={saving}
            className="px-4 py-2 bg-azul-acero text-white rounded-lg hover:opacity-90 transition font-medium disabled:opacity-50"
          >
            {saving ? 'Guardando...' : 'Guardar Cambios'}
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 text-grafito rounded-lg hover:bg-gray-50 transition font-medium"
          >
            Cerrar
          </button>
        </div>
      </div>

      {/* Alertas */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 flex justify-between items-center">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="text-red-500 hover:text-red-700">×</button>
        </div>
      )}
      {success && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-700">
          {success}
        </div>
      )}

      {/* Tabs Modo */}
      <div className="flex border-b border-gray-200">
        <button
          onClick={() => setModo('grid')}
          className={`px-4 py-2 font-medium border-b-2 transition ${
            modo === 'grid'
              ? 'border-azul-acero text-azul-acero'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Editor Visual (Grilla)
        </button>
        <button
          onClick={() => setModo('csv')}
          className={`px-4 py-2 font-medium border-b-2 transition ${
            modo === 'csv'
              ? 'border-azul-acero text-azul-acero'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Importar CSV
        </button>
      </div>

      {/* Modo Grid - Editor Visual */}
      {modo === 'grid' && (
        <div className="space-y-6">
          {/* Barra de herramientas */}
          <div className="flex flex-wrap gap-4 items-center bg-white/80 backdrop-blur p-4 rounded-2xl border border-gray-100">
            <button
              onClick={agregarCelda}
              className="px-4 py-2 bg-azul-acero/10 text-azul-acero rounded-lg hover:bg-azul-acero/20 transition font-medium flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Agregar Celda
            </button>
            <button
              onClick={generarCSVejemplo}
              onMouseDown={(e) => e.preventDefault()}
              className="px-4 py-2 bg-emerald-100 text-emerald-700 rounded-lg hover:bg-emerald-200 transition font-medium flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0l-4 4m4-4v12" />
              </svg>
              Cargar Plantilla
            </button>
            <div className="flex-1"></div>
            <div className="flex gap-6 text-sm text-gray-600">
              <span>Total: <strong className="text-grafito">{celdas.length}</strong></span>
              {Object.entries(resumenPorTipo).map(([tipo, count]) => (
                <span key={tipo} className="flex items-center gap-1">
                  <span className={`w-3 h-3 rounded ${TIPOS_VEHICULO[tipo as TipoVehiculo].color}`}></span>
                  {tipo}: <strong>{count}</strong>
                </span>
              ))}
            </div>
          </div>

          {/* Grilla de celdas */}
          <div
            ref={gridRef}
            className="bg-white/80 backdrop-blur p-4 rounded-2xl border border-gray-100"
            onDragOver={handleDragOver}
            onDrop={(e) => {
              e.preventDefault();
              setDraggedCell(null);
            }}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px]">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-sm font-semibold text-gray-600">
                    <th className="p-3 w-10">⋮⋮</th>
                    <th className="p-3">Código</th>
                    <th className="p-3">Tipo Vehículo</th>
                    <th className="p-3">Zona</th>
                    <th className="p-3">Nivel</th>
                    <th className="p-3">Precio Base</th>
                    <th className="p-3">Estado</th>
                    <th className="p-3 w-32">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {celdas.map((celda, index) => (
                    <tr
                      key={celda.codigo}
                      draggable
                      onDragStart={(e) => handleDragStart(e, celda)}
                      onDragOver={handleDragOver}
                      onDrop={(e) => handleDrop(e, celda)}
                      onDragEnd={handleDragEnd}
                      className={`transition-colors ${
                        draggedCell === celda ? 'opacity-50 bg-azul-acero/5' : ''
                      } ${index % 2 === 0 ? 'bg-gray-50/50' : ''}`}
                    >
                      <td className="p-3 cursor-grab text-gray-400 font-mono select-none">⋮⋮</td>
                      <td className="p-3 font-mono font-medium">{celda.codigo}</td>
                      <td className="p-3">
                        <span
                          className={`inline-flex items-center gap-2 px-2 py-1 rounded-full text-xs font-medium ${TIPOS_VEHICULO[celda.tipoVehiculo].color} text-white`}
                        >
                          {TIPOS_VEHICULO[celda.tipoVehiculo].icon} {TIPOS_VEHICULO[celda.tipoVehiculo].label}
                        </span>
                      </td>
                      <td className="p-3 font-medium">{celda.zona}</td>
                      <td className="p-3 text-gray-600">{celda.nivel || '-'}</td>
                      <td className="p-3 font-mono">${celda.precioBase.toLocaleString()}</td>
                      <td className="p-3">
                        {celda.estado && (
                          <span className={`px-2 py-1 rounded-full text-xs font-medium border ${ESTADOS_CELDA[celda.estado].color}`}>
                            {ESTADOS_CELDA[celda.estado].label}
                          </span>
                        )}
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => abrirEdicion(celda)}
                            className="px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded hover:bg-gray-200 transition"
                            title="Editar"
                          >
                            Editar
                          </button>
                          <button
                            onClick={() => handleEliminarCelda(celda)}
                            className="px-2 py-1 text-xs bg-red-50 text-red-600 rounded hover:bg-red-100 transition"
                            title="Eliminar"
                          >
                            Eliminar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {celdas.length === 0 && (
              <div className="text-center py-12 text-gray-500">
                <svg className="w-16 h-16 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
                </svg>
                <p className="text-lg font-medium">No hay celdas configuradas</p>
                <p className="text-sm">Haz clic en &quot;Agregar Celda&quot; o usa &quot;Cargar Plantilla&quot; para empezar</p>
              </div>
            )}

            {/* Resumen por zona */}
            <div className="mt-6 pt-4 border-t border-gray-200">
              <h3 className="font-semibold text-gray-700 mb-3">Resumen por Zona</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {Object.entries(resumenPorZona)
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([zona, count]) => (
                    <div
                      key={zona}
                      className="p-3 bg-gray-50 rounded-lg border border-gray-100 text-center"
                    >
                      <p className="text-2xl font-bold text-azul-acero">{count}</p>
                      <p className="text-xs text-gray-500 uppercase">Zona {zona}</p>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modo CSV - Importar */}
      {modo === 'csv' && (
        <div className="space-y-6">
          <div className="bg-white/80 backdrop-blur p-6 rounded-2xl border border-gray-100">
            <h3 className="font-semibold text-lg text-grafito mb-4">Importar Celdas desde CSV</h3>
            <p className="text-gray-600 mb-4">
              Formato esperado: <code className="bg-gray-100 px-2 py-1 rounded font-mono text-sm">codigo,tipo_vehiculo,zona,nivel,precio_base</code>
            </p>
            <p className="text-gray-600 mb-4">
              Tipos válidos: <strong>AUTO</strong>, <strong>MOTO</strong>, <strong>BICICLETA</strong>, <strong>DISCAPACITADOS</strong>
            </p>

            <div className="flex gap-2 mb-4">
              <button
                onClick={generarCSVejemplo}
                className="px-4 py-2 bg-azul-acero/10 text-azul-acero rounded-lg hover:bg-azul-acero/20 transition font-medium"
              >
                Cargar Ejemplo
              </button>
              <button
                onClick={() => setCsvText('')}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition font-medium"
              >
                Limpiar
              </button>
            </div>

            <textarea
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full h-64 font-mono text-sm p-4 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-azul-acero focus:border-transparent resize-y"
              placeholder="codigo,tipo_vehiculo,zona,nivel,precio_base
A01,AUTO,A,1,5000
A02,AUTO,A,1,5000
A03,MOTO,A,1,2500
B01,AUTO,B,1,4000
B02,BICICLETA,B,1,1500
C01,DISCAPACITADOS,C,1,5000"
            />
          </div>

          {/* Preview CSV */}
          {csvPreview && csvPreview.length > 0 && (
            <div className="bg-white/80 backdrop-blur p-6 rounded-2xl border border-gray-100">
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-semibold text-lg text-grafito">Vista Previa ({csvPreview.length} celdas)</h3>
                {csvErrors.length > 0 && (
                  <span className="px-3 py-1 bg-red-50 text-red-700 rounded-full text-sm font-medium">
                    {csvErrors.length} error(es)
                  </span>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px]">
                  <thead>
                    <tr className="border-b border-gray-200 text-left text-sm font-semibold text-gray-600">
                      <th className="p-3">Código</th>
                      <th className="p-3">Tipo Vehículo</th>
                      <th className="p-3">Zona</th>
                      <th className="p-3">Nivel</th>
                      <th className="p-3">Precio Base</th>
                    </tr>
                  </thead>
                  <tbody>
                    {csvPreview.map((celda: CeldaDTO, i: number) => (
                      <tr key={`${celda.codigo}-${i}`} className="border-b border-gray-100">
                        <td className="p-3 font-mono">{celda.codigo}</td>
                        <td className="p-3">
                          <span className={`inline-flex items-center gap-2 px-2 py-1 rounded-full text-xs font-medium ${TIPOS_VEHICULO[celda.tipoVehiculo].color} text-white`}>
                            {TIPOS_VEHICULO[celda.tipoVehiculo].icon} {TIPOS_VEHICULO[celda.tipoVehiculo].label}
                          </span>
                        </td>
                        <td className="p-3 font-medium">{celda.zona}</td>
                        <td className="p-3 text-gray-600">{celda.nivel || '-'}</td>
                        <td className="p-3 font-mono">${celda.precioBase.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {csvErrors.length > 0 && (
                <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                  <h4 className="font-semibold text-red-700 mb-2">Errores de validación:</h4>
                  <ul className="text-sm text-red-600 space-y-1">
                    {csvErrors.map((err, i) => (
                      <li key={i}>• {err}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {csvErrors.length > 0 && csvPreview === null && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <h4 className="font-semibold text-red-700 mb-2">Errores en el CSV:</h4>
              <ul className="text-sm text-red-600 space-y-1">
                {csvErrors.map((err, i) => (
                  <li key={i}>• {err}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Modal edición celda */}
      {showCellModal && selectedCell && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold text-grafito mb-4">Editar Celda: {selectedCell.codigo}</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Código</label>
                <input
                  type="text"
                  value={selectedCell.codigo}
                  onChange={(e) => setSelectedCell({ ...selectedCell, codigo: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-azul-acero font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tipo Vehículo</label>
                <select
                  value={selectedCell.tipoVehiculo}
                  onChange={(e) => setSelectedCell({ ...selectedCell, tipoVehiculo: e.target.value as TipoVehiculo })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-azul-acero"
                >
                  {Object.entries(TIPOS_VEHICULO).map(([key, value]) => (
                    <option key={key} value={key}>{value.icon} {value.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Zona</label>
                <input
                  type="text"
                  value={selectedCell.zona}
                  onChange={(e) => setSelectedCell({ ...selectedCell, zona: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-azul-acero uppercase"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nivel</label>
                <input
                  type="text"
                  value={selectedCell.nivel || ''}
                  onChange={(e) => setSelectedCell({ ...selectedCell, nivel: e.target.value || undefined })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-azul-acero"
                  placeholder="Ej: 1, 2, PB, SÓTANO"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Precio Base (COP)</label>
                <input
                  type="number"
                  value={selectedCell.precioBase}
                  onChange={(e) => setSelectedCell({ ...selectedCell, precioBase: parseInt(e.target.value) || 0 })}
                  min="0"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-azul-acero"
                />
              </div>
              {selectedCell.estado && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Estado</label>
                  <select
                    value={selectedCell.estado}
                    onChange={(e) => setSelectedCell({ ...selectedCell, estado: e.target.value as EstadoCelda })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-azul-acero"
                  >
                    {Object.entries(ESTADOS_CELDA).map(([key, value]) => (
                      <option key={key} value={key}>{value.label}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => setShowCellModal(false)}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
              >
                Cancelar
              </button>
              <button
                onClick={() => handleActualizarCelda(selectedCell)}
                className="px-4 py-2 bg-azul-acero text-white rounded-lg hover:opacity-90 transition"
              >
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}