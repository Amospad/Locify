'use client';

import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import * as maplibregl from 'maplibre-gl';
import { Map as MapaGL, Marker, NavigationControl, ScaleControl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import Supercluster from 'supercluster';

import { motion, AnimatePresence } from 'framer-motion';
import { crearReserva } from '@/lib/api';
import ReservaExitosaModal, { type ReservaModalProps } from './ReservaExitosaModal';
import { type Sede } from '@/types/sede';

const CENTRO_MEDELLIN: [number, number] = [-75.5636, 6.2442];
const ESTILO_MAPA = 'https://tiles.openfreemap.org/styles/liberty';

const COP = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

// Configuración de clustering
const CLUSTER_RADIUS = 60; // px
const MAX_ZOOM_CLUSTER = 15;

/**
 * Crea un pin/marcador individual optimizado
 */
function crearPin(sede: Sede): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'marker-pill';
  el.style.cssText = `
    transform: translate(-50%, -100%);
    cursor: pointer;
    pointer-events: auto;
    will-change: transform;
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
  el.setAttribute('aria-label', `${sede.nombre}: ${COP.format(sede.precioHora)}/h`);
  return el;
}

/**
 * Crea un pin para clusters (múltiples sedes agrupadas)
 */
function crearClusterPin(count: number): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'cluster-pill';
  el.style.cssText = `
    transform: translate(-50%, -100%);
    cursor: pointer;
    pointer-events: auto;
    will-change: transform;
  `;
  el.innerHTML = `
    <div style="
      background: linear-gradient(135deg, #2F5D9F, #00C853);
      color: white;
      padding: 8px 16px;
      border-radius: 9999px;
      font-size: 13px;
      font-weight: 700;
      white-space: nowrap;
      box-shadow: 0 10px 30px -10px rgba(47,93,159,0.6);
      border: 2px solid rgba(255,255,255,0.15);
      display: flex;
      align-items: center;
      gap: 6px;
    ">
      <span style="display:inline-flex;width:18px;height:18px;border-radius:50%;background:rgba(255,255,255,0.2);align-items:center;justify-content:center;font-size:11px;font-weight:800;color:#fff;">${count}</span>
      <span>${count} sedes</span>
    </div>
  `;
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', `${count} parqueaderos cercanos`);
  return el;
}

export default function MapaParqueaderos({ sedes: sedesProp = [] }: { sedes?: Sede[] }) {
  const contenedorRef = useRef<HTMLDivElement>(null);
  const mapaRef = useRef<MapaGL | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const clusterRef = useRef<Supercluster | null>(null);
  
  const [cargando, setCargando] = useState(true);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [sedes, setSedes] = useState<Sede[]>(sedesProp);
  const [sedeSeleccionada, setSedeSeleccionada] = useState<Sede | null>(null);
  const [reservaModal, setReservaModal] = useState<{
    abierto: boolean;
    sede: Sede | null;
    cargando: boolean;
    error: string | null;
  }>({ abierto: false, sede: null, cargando: false, error: null });

  const [reservaExitosa, setReservaExitosa] = useState<ReservaModalProps | null>(null);

  // Sincronizar props con estado
  useEffect(() => {
    setSedes(sedesProp ?? []);
  }, [sedesProp]);

  // Preparar datos para clustering (memoizado)
  const geojsonData = useMemo(() => {
    return {
      type: 'FeatureCollection' as const,
      features: sedes
        .filter(sede => {
          const lat = Number(sede.latitud);
          const lng = Number(sede.longitud);
          return !isNaN(lat) && !isNaN(lng);
        })
        .map(sede => {
          return {
            type: 'Feature' as const,
            geometry: {
              type: 'Point' as const,
              coordinates: [Number(sede.longitud), Number(sede.latitud)] as [number, number],
            },
            properties: {
              id: sede.id,
              nombre: sede.nombre,
              direccion: sede.direccion,
              precioHora: sede.precioHora,
              capacidadTotal: sede.capacidadTotal,
            },
          };
        }),
    };
  }, [sedes]);

  // Función para renderizar clusters/marcadores (definida antes del useEffect para evitar warning de dependencias)
  const renderClusterMarkers = useCallback(() => {
    const mapa = mapaRef.current;
    const cluster = clusterRef.current;
    if (!mapa || !cluster || !mapLoaded) return;

    // Limpiar marcadores existentes
    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    const zoom = Math.floor(mapa.getZoom());
    const bbox = mapa.getBounds().toArray().flat() as [number, number, number, number];
    const clusters = cluster.getClusters(bbox, zoom);

    clusters.forEach((clusterFeature) => {
      const coords = clusterFeature.geometry.coordinates as [number, number];
      const props = clusterFeature.properties as { cluster?: boolean; point_count?: number; cluster_id?: number; id?: string };

      if (props.cluster) {
        // Es un cluster - mostrar pin agrupado
        const pointCount = props.point_count ?? 0;
        const pin = crearClusterPin(pointCount);
        const marker = new Marker({ element: pin })
          .setLngLat(coords)
          .addTo(mapa);

        pin.addEventListener('click', () => {
          const clusterId = props.cluster_id ?? 0;
          const expansionZoom = cluster.getClusterExpansionZoom(clusterId);
          mapa.flyTo({ center: coords, zoom: expansionZoom, duration: 800 });
        });

        markersRef.current.push(marker);
      } else {
        // Es un marcador individual - sede
        const sede = sedes.find(s => s.id === props.id);
        if (sede) {
          const pin = crearPin(sede);
          const marker = new Marker({ element: pin })
            .setLngLat(coords)
            .addTo(mapa);
          markersRef.current.push(marker);
        }
      }
    });
  }, [sedes, mapLoaded]);

  // Inicializar mapa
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
      // Optimizaciones de rendimiento
      fadeDuration: 0,
    });

    mapaRef.current = mapa;
    mapa.addControl(new NavigationControl({ showCompass: true }), 'bottom-right');
    mapa.addControl(new ScaleControl({ unit: 'metric' }), 'bottom-left');

    mapa.on('load', () => {
      setMapLoaded(true);
      setCargando(false);
      
      // Inicializar Supercluster para clustering
      if (geojsonData.features.length > 0) {
        clusterRef.current = new Supercluster({
          radius: CLUSTER_RADIUS,
          maxZoom: MAX_ZOOM_CLUSTER,
          minZoom: 0,
        });
        clusterRef.current.load(geojsonData.features);
        renderClusterMarkers();
      }
    });

    mapa.on('error', (e) => {
      console.error('[Mapa] GL Error:', e);
      if (!mapa.loaded()) setCargando(false);
    });

    // Re-renderizar clusters en zoom/move
    mapa.on('moveend', renderClusterMarkers);
    mapa.on('zoomend', renderClusterMarkers);

    return () => {
      mapa.off('moveend', renderClusterMarkers);
      mapa.off('zoomend', renderClusterMarkers);
      markersRef.current.forEach(m => m.remove());
      mapa.remove();
      mapaRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [renderClusterMarkers]);

  // Re-renderizar cuando cambien las sedes
  useEffect(() => {
    if (!mapLoaded) return;
    if (clusterRef.current && geojsonData.features.length > 0) {
      clusterRef.current.load(geojsonData.features);
      renderClusterMarkers();
    }
  }, [geojsonData.features, mapLoaded, renderClusterMarkers]);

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
           setReservaExitosa({ id: res.id, codigoQr: res.codigoQr, modalidad, sede });
        }
      } else {
        setReservaExitosa({ id: res.id, codigoQr: res.codigoQr, modalidad, sede });
      }
      setReservaModal({ abierto: false, sede: null, cargando: false, error: null });
    } catch (e) {
      setReservaModal(p => ({ ...p, cargando: false, error: e instanceof Error ? e.message : 'Error' }));
    }
  }

  return (
    <div className="relative h-full w-full">
      <div ref={contenedorRef} className="absolute inset-0 w-full h-full" />
      {cargando && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-fondo/80 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center gap-4 text-grafito"
          >
            <div className="size-12 border-4 border-acero/30 border-t-verde-esmeralda rounded-full animate-spin" />
            <p className="font-medium">Cargando mapa...</p>
          </motion.div>
        </div>
      )}
      
      <AnimatePresence>
        {sedeSeleccionada && (
          <motion.div
            className="fixed inset-x-0 bottom-0 z-40 p-4"
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          >
            <div className="mx-auto max-w-lg rounded-3xl glass p-5 shadow-2xl border border-white/20">
              <h3 className="text-xl font-bold text-grafito">{sedeSeleccionada.nombre}</h3>
              <p className="text-grafito/60 mt-1">{sedeSeleccionada.direccion}</p>
              <div className="mt-4 flex justify-between items-center">
                <span className="text-2xl font-bold text-acero">{COP.format(sedeSeleccionada.precioHora)}<span className="text-base font-medium text-grafito/60">/h</span></span>
                <span className="inline-flex items-center gap-1 rounded-full bg-verde-esmeralda/10 text-verde-esmeralda px-3 py-1 text-sm font-semibold">
                  <span className="size-1.5 rounded-full bg-verde-esmeralda" />
                  {sedeSeleccionada.capacidadTotal} cupos
                </span>
              </div>
              <button
                onClick={() => setReservaModal({ abierto: true, sede: sedeSeleccionada, cargando: false, error: null })}
                className="mt-4 w-full rounded-full bg-acero py-3 font-bold text-white transition-all hover:bg-azul-profundo active:scale-[0.98]"
              >
                Reservar
              </button>
              <button onClick={() => setSedeSeleccionada(null)} className="mt-2 w-full text-grafito/50 hover:text-grafito/70 transition-colors">Cerrar</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {reservaModal.abierto && reservaModal.sede && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
        >
          <motion.div
            initial={{ scale: 0.95, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            className="w-full max-w-md rounded-3xl glass p-6 shadow-2xl border border-white/20"
          >
            <h2 className="text-xl font-bold text-grafito">Confirmar reserva</h2>
            <p className="mt-2 text-grafito/70">Sede: {reservaModal.sede.nombre}</p>
            <div className="mt-4 grid gap-3">
              <button 
                onClick={() => confirmarReserva('GARANTIZADA')} 
                className="rounded-xl border border-grafito/10 p-4 text-left hover:border-acero/50 transition-colors glass"
              >
                <p className="font-bold text-grafito">Garantizada</p>
                <p className="text-sm text-grafito/60 mt-1">Celda fija exclusiva.</p>
              </button>
              <button 
                onClick={() => confirmarReserva('EXPRES')} 
                className="rounded-xl border border-grafito/10 p-4 text-left hover:border-acero/50 transition-colors glass"
              >
                <p className="font-bold text-grafito">Exprés</p>
                <p className="text-sm text-grafito/60 mt-1">Asignación al llegar.</p>
              </button>
            </div>
            <button 
              onClick={() => setReservaModal({ abierto: false, sede: null, cargando: false, error: null })} 
              className="mt-4 w-full py-2 text-grafito/50 font-medium hover:text-grafito/70 transition-colors"
            >
              Cancelar
            </button>
          </motion.div>
        </motion.div>
      )}

      <ReservaExitosaModal isOpen={reservaExitosa !== null} onClose={() => setReservaExitosa(null)} reserva={reservaExitosa} />
    </div>
  );
}
