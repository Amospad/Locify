'use client';

import { useState, useEffect, useCallback } from 'react';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

interface Celda {
  id: string;
  estado: 'LIBRE' | 'OCUPADA' | 'RESERVADA';
  zona: 'A' | 'B';
  vehiculo: string | null;
  tipoEstancia: 'EXPRES' | 'GARANTIZADA';
}

interface SesionGuardada {
  token: string;
  usuario: {
    id: string;
    email: string;
    rol: 'CONDUCTOR' | 'OPERADOR' | 'ADMIN';
  };
}

function obtenerHeadersDemo(): Record<string, string> {
  const sesionCruda = localStorage.getItem('locify.sesion');
  let token = '';
  let email = '';
  
  if (sesionCruda) {
    try {
      const sesion = JSON.parse(sesionCruda) as SesionGuardada;
      token = sesion.token || '';
      email = sesion.usuario?.email || '';
    } catch {
      // ignore parse errors
    }
  }
  
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };
  
  // En modo demo, enviar el email para que el backend sepa qué rol simular
  if (token === 'demo-token-123' && email) {
    headers['X-Demo-Email'] = email;
  }
  
  return headers;
}

export default function GridMapaCeldas({ sedeId }: { sedeId: string }) {
  const [celdas, setCeldas] = useState<Celda[]>([]);
  const [cargando, setCargando] = useState(true);
  const [vehiculoInput, setVehiculoInput] = useState('');
  const [tipoEstancia, setTipoEstancia] = useState<'EXPRES' | 'GARANTIZADA'>('EXPRES');
  const [mensaje, setMensaje] = useState<string | null>(null);

  const cargarMapa = useCallback(async () => {
    try {
      setCargando(true);
      const res = await fetch(`${API_BASE}/api/operador/sedes/${sedeId}/mapa`, {
        headers: obtenerHeadersDemo(),
      });
      if (res.ok) {
        const data = await res.json();
        setCeldas(data.celdas);
      } else {
        // Fallback demo si no hay sesión real o backend
        setCeldas([
          { id: 'A1', estado: 'LIBRE', zona: 'A', vehiculo: null, tipoEstancia: 'EXPRES' },
          { id: 'A2', estado: 'OCUPADA', zona: 'A', vehiculo: 'ABC-123', tipoEstancia: 'EXPRES' },
          { id: 'A3', estado: 'LIBRE', zona: 'A', vehiculo: null, tipoEstancia: 'EXPRES' },
          { id: 'A4', estado: 'OCUPADA', zona: 'A', vehiculo: 'XYZ-789', tipoEstancia: 'EXPRES' },
          { id: 'B1', estado: 'LIBRE', zona: 'B', vehiculo: null, tipoEstancia: 'GARANTIZADA' },
          { id: 'B2', estado: 'OCUPADA', zona: 'B', vehiculo: 'DEF-456', tipoEstancia: 'GARANTIZADA' },
          { id: 'B3', estado: 'LIBRE', zona: 'B', vehiculo: null, tipoEstancia: 'GARANTIZADA' },
          { id: 'B4', estado: 'OCUPADA', zona: 'B', vehiculo: 'GHI-789', tipoEstancia: 'GARANTIZADA' },
        ]);
      }
    } catch {
      // Mock de respaldo en caso de fallo de red
      setCeldas([
        { id: 'A1', estado: 'LIBRE', zona: 'A', vehiculo: null, tipoEstancia: 'EXPRES' },
        { id: 'A2', estado: 'OCUPADA', zona: 'A', vehiculo: 'ABC-123', tipoEstancia: 'EXPRES' },
        { id: 'A3', estado: 'LIBRE', zona: 'A', vehiculo: null, tipoEstancia: 'EXPRES' },
        { id: 'A4', estado: 'OCUPADA', zona: 'A', vehiculo: 'XYZ-789', tipoEstancia: 'EXPRES' },
        { id: 'B1', estado: 'LIBRE', zona: 'B', vehiculo: null, tipoEstancia: 'GARANTIZADA' },
        { id: 'B2', estado: 'OCUPADA', zona: 'B', vehiculo: 'DEF-456', tipoEstancia: 'GARANTIZADA' },
        { id: 'B3', estado: 'LIBRE', zona: 'B', vehiculo: null, tipoEstancia: 'GARANTIZADA' },
        { id: 'B4', estado: 'OCUPADA', zona: 'B', vehiculo: 'GHI-789', tipoEstancia: 'GARANTIZADA' },
      ]);
    } finally {
      setCargando(false);
    }
  }, [sedeId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargarMapa();
  }, [cargarMapa]);

  const asignarInteligente = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehiculoInput.trim()) return;

    try {
      const res = await fetch(`${API_BASE}/api/operador/sedes/${sedeId}/asignar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...obtenerHeadersDemo(),
        },
        body: JSON.stringify({ vehiculo: vehiculoInput.trim(), tipoEstancia }),
      });

      const data = await res.json();
      if (res.ok) {
        setMensaje(data.mensaje);
        setVehiculoInput('');
        cargarMapa();
      } else {
        setMensaje(`Error: ${data.error || 'No se pudo asignar celda'}`);
      }
    } catch {
      setMensaje('Error de conexión al asignar celda.');
    }
  };

  if (cargando) {
    return <div className="p-6 text-center text-grafito/60">Cargando mapa de celdas de la sede...</div>;
  }

  const zonaA = celdas.filter((c) => c.zona === 'A');
  const zonaB = celdas.filter((c) => c.zona === 'B');

  return (
    <div className="space-y-6">
      <div className="bg-white/80 backdrop-blur-md p-6 rounded-3xl border border-grafito/10 shadow-sm">
        <h2 className="text-lg font-black mb-4">Asignación Inteligente por Duración (FT-11)</h2>
        <form onSubmit={asignarInteligente} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            placeholder="Placa del vehículo (ej. ABC-123)"
            value={vehiculoInput}
            onChange={(e) => setVehiculoInput(e.target.value)}
            className="px-4 py-3 rounded-xl border border-grafito/20 font-mono focus:outline-none focus:ring-2 focus:ring-azul-acero"
          />
          <select
            value={tipoEstancia}
            onChange={(e) => setTipoEstancia(e.target.value as 'EXPRES' | 'GARANTIZADA')}
            className="px-4 py-3 rounded-xl border border-grafito/20 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-azul-acero"
          >
            <option value="EXPRES">Estancia Corta / Expres (Prioriza Zona A)</option>
            <option value="GARANTIZADA">Estancia Larga / Garantizada (Prioriza Zona B)</option>
          </select>
          <button
            type="submit"
            className="bg-verde-esmeralda text-white font-bold py-3 rounded-xl hover:opacity-95 transition-all shadow-md"
          >
            Asignar Celda Óptima
          </button>
        </form>
        {mensaje && (
          <div className="mt-4 p-4 rounded-xl bg-azul-acero/10 text-azul-acero font-medium text-sm">
            {mensaje}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white/80 backdrop-blur-md p-6 rounded-3xl border border-grafito/10 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-base text-azul-acero">Zona A (Frente / Estancias Cortas)</h3>
            <span className="text-xs bg-azul-acero/10 text-azul-acero px-3 py-1 rounded-full font-bold">Salida Rápida</span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {zonaA.map((celda) => (
              <div
                key={celda.id}
                className={`p-4 rounded-2xl border transition-all ${
                  celda.estado === 'LIBRE'
                    ? 'bg-verde-esmeralda/10 border-verde-esmeralda/30 text-verde-esmeralda'
                    : 'bg-red-500/10 border-red-500/30 text-red-600'
                }`}
              >
                <div className="flex justify-between font-black text-sm mb-1">
                  <span>Celda {celda.id}</span>
                  <span className="text-xs uppercase px-2 py-0.5 rounded bg-white/50">{celda.estado}</span>
                </div>
                <div className="text-xs font-mono font-bold mt-2">
                  {celda.vehiculo ? `Vehículo: ${celda.vehiculo}` : 'Disponible'}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white/80 backdrop-blur-md p-6 rounded-3xl border border-grafito/10 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-base text-purple-700">Zona B (Fondo / Estancias Largas)</h3>
            <span className="text-xs bg-purple-100 text-purple-700 px-3 py-1 rounded-full font-bold">Estacionamiento Profundo</span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {zonaB.map((celda) => (
              <div
                key={celda.id}
                className={`p-4 rounded-2xl border transition-all ${
                  celda.estado === 'LIBRE'
                    ? 'bg-verde-esmeralda/10 border-verde-esmeralda/30 text-verde-esmeralda'
                    : 'bg-red-500/10 border-red-500/30 text-red-600'
                }`}
              >
                <div className="flex justify-between font-black text-sm mb-1">
                  <span>Celda {celda.id}</span>
                  <span className="text-xs uppercase px-2 py-0.5 rounded bg-white/50">{celda.estado}</span>
                </div>
                <div className="text-xs font-mono font-bold mt-2">
                  {celda.vehiculo ? `Vehículo: ${celda.vehiculo}` : 'Disponible'}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
