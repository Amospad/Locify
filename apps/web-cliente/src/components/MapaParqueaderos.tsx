'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import * as maplibregl from 'maplibre-gl';
import { Map as MapaGL, Marker, NavigationControl, ScaleControl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

import { motion, AnimatePresence } from 'framer-motion';
import { crearReserva, ErrorDeReserva, type ReservaCreada } from '@/lib/api';
import ReservaExitosaModal, { type ReservaModalProps } from './ReservaExitosaModal';
import StripePaymentModal from './StripePaymentModal';
import { type Sede } from '@/types/sede';

const CENTRO_MEDELLIN: [number, number] = [-75.5636, 6.2442];
const ESTILO_MAPA = 'https://tiles.openfreemap.org/styles/liberty';

const COP = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

function crearPin(sede: Sede): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'marker-pill';
  el.style.cssText = `
    transform: translate(-50%, -100%);
    cursor: pointer;
    pointer-events: auto;
  `;
  el.innerHTML = `
    <div style="
      background: #1F2937;
      color: white;
      padding: 6px 12px;
      border-radius: 9999px;
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
      box-shadow: 0 8px 20px -8px rgba(0,0,0,0.4);
      border: 1px solid rgba(255,255,255,0.08);
      display: flex;
      align-items: center;
      gap: 6px;
    ">
      <span style="display:inline-flex;width:16px;height:16px;border-radius:50%;background:#00C853;align-items:center;justify-content:center;font-size:10px;font-weight:800;color:#fff;">P</span>
      ${COP.format(sede.precioHora)}/h
    </div>
  `;
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', `${sede.nombre}: ${sede.precioHora} por hora`);
  return el;
}

export default function MapaParqueaderos({ sedes: sedesProp = [] }: { sedes?: Sede[] }) {
  const contenedorRef = useRef<HTMLDivElement>(null);
  const mapaRef = useRef<MapaGL | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const [cargando, setCargando] = useState(true);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [consulta, setConsulta] = useState('');
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [ubicandose, setUbicandose] = useState(false);
  const [sedes, setSedes] = useState<Sede[]>(sedesProp);
  const [errorSedes, setErrorSedes] = useState<string | null>(null);
  const [sedeSeleccionada, setSedeSeleccionada] = useState<Sede | null>(null);
  const [reservaModal, setReservaModal] = useState<{
    abierto: boolean;
    sede: Sede | null;
    cargando: boolean;
    error: string | null;
  }>({ abierto: false, sede: null, cargando: false, error: null });

  const [reservaExitosa, setReservaExitosa] = useState<ReservaModalProps | null>(null);
  const [stripeState, setStripeState] = useState<{ reservaId: string; clientSecret: string } | null>(null);
  const [showStripeModal, setShowStripeModal] = useState(false);

  useEffect(() => {
    setSedes(sedesProp ?? []);
  }, [sedesProp]);

  useEffect(() => {
    if (!contenedorRef.current) return;

    try {
      maplibregl.setWorkerUrl('/maplibre-gl-worker.mjs');
    } catch (e) { console.warn('Worker error:', e); }

    const mapa = new MapaGL({
      container: contenedorRef.current,
      style: ESTILO_MAPA,
      center: CENTRO_MEDELLIN,
      zoom: 13,
      pitch: 45,
      bearing: -17.6,
    });

    mapaRef.current = mapa;
    mapa.addControl(new NavigationControl({ showCompass: true }), 'bottom-right');
    mapa.addControl(new ScaleControl({ unit: 'metric' }), 'bottom-left');

    mapa.on('load', () => {
      setMapLoaded(true);
      setCargando(false);
    });

    mapa.on('error', (e) => {
      console.error('[Mapa] GL Error:', e);
      if (!mapa.loaded()) setCargando(false);
    });

    return () => {
      mapa.remove();
      mapaRef.current = null;
    };
  }, []);

  useEffect(() => {
    const mapa = mapaRef.current;
    if (!mapa || !mapLoaded) return;

    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    sedes.forEach((sede) => {
      if (!sede) return;

      const rawLat = (sede as any).latitud ?? (sede as any).lat;
      const rawLng = (sede as any).longitud ?? (sede as any).lng;
      const lat = Number(rawLat);
      const lng = Number(rawLng);

      console.log(`[DEBUG] Marcador sede: ${sede.id}, lat: ${lat}, lng: ${lng}`);

      if (isNaN(lat) || isNaN(lng)) {
        console.warn(`[DEBUG] Coordenadas inválidas para sede ${sede.id}: lat=${rawLat}, lng=${rawLng}`);
        return;
      }

      try {
        const pin = crearPin(sede);
        const l_lat = lat; // Variable local para asegurar tipo
        const l_lng = lng; // Variable local para asegurar tipo
        
        const marker = new Marker({ element: pin })
          .setLngLat([l_lng, l_lat])
          .addTo(mapa);

        pin.addEventListener('click', () => {
          setSedeSeleccionada(sede);
          mapa.flyTo({ center: [lng, lat], zoom: 15, duration: 1200 });
        });

        markersRef.current.push(marker);
      } catch (e) {
        console.error('[Mapa] Error marcador:', sede.id, e);
      }
    });
  }, [sedes, mapLoaded]);

  async function confirmarReserva(modalidad: 'GARANTIZADA' | 'EXPRES') {
    const sede = reservaModal.sede;
    if (!sede) return;
    setReservaModal(p => ({ ...p, cargando: true, error: null }));

    try {
      const res = await crearReserva(sede.id, modalidad);
      if (modalidad === 'GARANTIZADA') {
        const stripeKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
        if (!stripeKey || process.env.NEXT_PUBLIC_DEMO_MODE === 'true') {
           setReservaExitosa({ id: res.id, codigoQr: res.codigoQr, modalidad, sede });
        } else {
           // Lógica real de Stripe omitida para brevedad en demo
           setReservaExitosa({ id: res.id, codigoQr: res.codigoQr, modalidad, sede });
        }
      } else {
        setReservaExitosa({ id: res.id, codigoQr: res.codigoQr, modalidad, sede });
      }
      setReservaModal({ abierto: false, sede: null, cargando: false, error: null });
    } catch (e: any) {
      setReservaModal(p => ({ ...p, cargando: false, error: e.message || 'Error' }));
    }
  }

  return (
    <div className="relative h-full w-full">
      <div ref={contenedorRef} className="absolute inset-0 w-full h-full" />
      {cargando && <div className="absolute inset-0 z-10 flex items-center justify-center bg-gray-100">Cargando...</div>}
      
      <AnimatePresence>
        {sedeSeleccionada && (
          <motion.div
            className="fixed inset-x-0 bottom-0 z-40 p-4"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
          >
            <div className="mx-auto max-w-lg rounded-3xl bg-white p-5 shadow-2xl">
              <h3 className="text-xl font-bold">{sedeSeleccionada.nombre}</h3>
              <p className="text-gray-500">{sedeSeleccionada.direccion}</p>
              <div className="mt-4 flex justify-between">
                <span>{COP.format(sedeSeleccionada.precioHora)}/h</span>
                <span className="font-semibold text-green-600">Disponible</span>
              </div>
              <button
                onClick={() => setReservaModal({ abierto: true, sede: sedeSeleccionada, cargando: false, error: null })}
                className="mt-4 w-full rounded-full bg-blue-600 py-3 font-bold text-white"
              >
                Reservar
              </button>
              <button onClick={() => setSedeSeleccionada(null)} className="mt-2 w-full text-gray-400">Cerrar</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {reservaModal.abierto && reservaModal.sede && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6">
            <h2 className="text-xl font-bold">Confirmar reserva</h2>
            <p className="mt-2">Sede: {reservaModal.sede.nombre}</p>
            <div className="mt-4 grid gap-3">
              <button onClick={() => confirmarReserva('GARANTIZADA')} className="rounded-xl border p-4 text-left hover:border-blue-500">
                <p className="font-bold">Garantizada</p>
                <p className="text-sm text-gray-500">Celda fija exclusiva.</p>
              </button>
              <button onClick={() => confirmarReserva('EXPRES')} className="rounded-xl border p-4 text-left hover:border-blue-500">
                <p className="font-bold">Exprés</p>
                <p className="text-sm text-gray-500">Asignación al llegar.</p>
              </button>
            </div>
            <button onClick={() => setReservaModal({ abierto: false, sede: null, cargando: false, error: null })} className="mt-4 w-full py-2 text-gray-400">Cancelar</button>
          </div>
        </div>
      )}

      <ReservaExitosaModal isOpen={reservaExitosa !== null} onClose={() => setReservaExitosa(null)} reserva={reservaExitosa} />
    </div>
  );
}
