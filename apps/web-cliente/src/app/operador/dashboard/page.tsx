'use client';

import { useEffect, useState, useCallback, useRef, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { obtenerSesion, listarReservasActivas, checkInReserva, checkOutReserva, type SesionIniciada, type ReservaActiva } from '@/lib/api';
import { Html5Qrcode } from 'html5-qrcode';
import GridMapaCeldas from '@/components/operador/GridMapaCeldas';

const NOOP = () => () => {};
function getSesionClient(): SesionIniciada | null { return obtenerSesion(); }
function getSesionServer(): SesionIniciada | null { return null; }

export default function OperadorDashboardPage() {
  const router = useRouter();
  const sesion = useSyncExternalStore(NOOP, getSesionClient, getSesionServer);
  const [reservas, setReservas] = useState<ReservaActiva[]>([]);
  const escanerRef = useRef<Html5Qrcode | null>(null);

  useEffect(() => {
    if (!sesion) router.replace('/iniciar-sesion');
  }, [sesion, router]);

  const cargarDatos = useCallback(async () => {
    if (sesion) {
      const data = await listarReservasActivas('default-sede');
      setReservas(data);
    }
  }, [sesion]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargarDatos();
  }, [cargarDatos]);

  const iniciarEscaner = async () => {
    const escaner = new Html5Qrcode('qr-reader');
    escanerRef.current = escaner;
    await escaner.start({ facingMode: 'environment' }, { fps: 10, qrbox: 250 }, async (q) => {
      await checkInReserva(q);
      await cargarDatos();
      await escaner.stop();
    }, () => {});
  };

  return (
    <main className="min-h-screen bg-[oklch(98%_0.01_255)] p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex justify-between items-center bg-white/80 backdrop-blur-md p-6 rounded-3xl border border-grafito/10 shadow-sm">
          <div>
            <h1 className="text-2xl font-black">Dashboard Operador — Sede Principal</h1>
            <p className="text-sm text-grafito/60">Monitoreo en vivo de celdas (Mapa de Celdas) y asignación inteligente.</p>
          </div>
          <button onClick={cargarDatos} className="bg-azul-acero text-white px-6 py-2 rounded-xl font-bold text-sm shadow-sm hover:opacity-95">Actualizar</button>
        </header>

        {/* Componente principal de Mapa de Celdas y Zonificación */}
        <GridMapaCeldas sedeId="default-sede" />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 bg-white/80 backdrop-blur-md p-6 rounded-3xl border border-grafito/10 shadow-sm">
            <h2 className="font-bold mb-4 text-base">Reservas Activas y Check-In</h2>
            <table className="w-full text-sm">
              <thead className="text-grafito/40 border-b border-grafito/10"><tr className="text-left"><th className="pb-4">Placa / Código</th><th className="pb-4">Duración</th><th className="pb-4">Acción</th></tr></thead>
              <tbody>
                {reservas.map(r => (
                  <tr key={r.id} className="border-b border-grafito/5">
                    <td className="py-4 font-mono font-bold">{r.codigoQr}</td>
                    <td className="py-4">{r.duracionMinutos} min</td>
                    <td className="py-4"><button onClick={() => checkOutReserva(r.id).then(cargarDatos)} className="text-red-600 font-bold hover:underline">Check-out</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <aside className="bg-white/80 backdrop-blur-md p-6 rounded-3xl border border-grafito/10 shadow-sm h-fit">
            <h2 className="font-bold mb-4 text-base">Escáner QR</h2>
            <div id="qr-reader" className="aspect-square bg-grafito/5 rounded-2xl mb-4 overflow-hidden flex items-center justify-center text-xs text-grafito/50">Cámara inactiva</div>
            <button onClick={iniciarEscaner} className="w-full bg-verde-esmeralda text-white py-4 rounded-2xl font-black shadow-md hover:opacity-95">Activar Cámara</button>
          </aside>
        </div>
      </div>
    </main>
  );
}
