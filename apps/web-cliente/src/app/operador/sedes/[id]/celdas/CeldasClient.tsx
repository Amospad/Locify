'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { listarSedesOperador, type SedeOperador } from '@/lib/api';
import CellEditor from '@/components/operador/CellEditor';

export default function CeldasClient() {
  const params = useParams();
  const router = useRouter();
  const sedeId = params.id as string;

  const [sede, setSede] = useState<SedeOperador | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function cargarSede() {
      try {
        setLoading(true);
        const sedes = await listarSedesOperador();
        const found = sedes.find((s) => s.id === sedeId);
        if (found) {
          setSede(found);
        } else {
          setError('Sede no encontrada');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al cargar sede');
      } finally {
        setLoading(false);
      }
    }
    cargarSede();
  }, [sedeId]);

  const handleClose = () => {
    router.push('/operador/sedes');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-azul-acero border-t-transparent"></div>
      </div>
    );
  }

  if (error || !sede) {
    return (
      <div className="max-w-2xl mx-auto p-8 text-center">
        <div className="bg-red-50 border border-red-200 rounded-2xl p-8">
          <svg className="w-16 h-16 mx-auto text-red-500 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <h2 className="text-xl font-bold text-red-700 mb-2">No se pudo cargar la sede</h2>
          <p className="text-red-600 mb-6">{error || 'Sede no encontrada'}</p>
          <button
            onClick={handleClose}
            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
          >
            Volver a Mis Sedes
          </button>
        </div>
      </div>
    );
  }

  return <CellEditor sedeId={sede.id} nombreSede={sede.nombre} onClose={handleClose} />;
}