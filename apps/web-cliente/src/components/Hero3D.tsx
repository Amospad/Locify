'use client';

import { Suspense, useRef, useEffect, useState, lazy } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment } from '@react-three/drei';
import { motion } from 'framer-motion';

/**
 * Hero3D - Componente 3D optimizado con lazy loading y soporte para reduced motion
 * 
 * Optimizaciones:
 * - Lazy loading: Solo carga el canvas 3D cuando entra en viewport (IntersectionObserver)
 * - Reduced motion: Respeta prefers-reduced-motion del usuario
 * - Fallback estático: Gradiente CSS ligero en lugar de 3D pesado
 * - Suspense boundary: Evita bloqueo de renderizado durante la carga
 * - PWA-ready: Assets 3D cacheables via service worker
 */

// Lazy load del componente 3D pesado
const FloatingGeometry = lazy(() => import('./Hero3DFloatingGeometry').then(m => ({ default: m.FloatingGeometry })));

function FallbackScene() {
  return (
    <div className="absolute inset-0 z-0" role="img" aria-label="Fondo decorativo LOCIFY">
      <div className="absolute inset-0 bg-gradient-to-br from-[#0B1220] via-[#0B1220] to-[#1a2335]" />
      <div className="absolute inset-0 opacity-40 mix-blend-screen bg-[radial-gradient(60%_60%_at_50%_40%,rgba(47,93,159,0.35),transparent_60%),radial-gradient(40%_40%_at_70%_70%,rgba(0,200,83,0.25),transparent_60%)]" />
      <div className="absolute inset-0 flex items-center justify-center">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
          className="size-64 rounded-full bg-gradient-to-br from-acero/20 to-verde-esmeralda/20 blur-3xl"
        />
      </div>
    </div>
  );
}

function Canvas3D() {
  return (
    <div className="absolute inset-0 z-0">
      <Canvas
        camera={{ position: [0, 0, 10], fov: 50 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        style={{ background: 'transparent' }}
      >
        <Suspense fallback={null}>
          <Environment preset="city" />
          <ambientLight intensity={0.5} />
          <pointLight position={[10, 10, 10]} intensity={1} color="#2F5D9F" />
          <FloatingGeometry />
          <OrbitControls enableZoom={false} autoRotate autoRotateSpeed={0.5} />
        </Suspense>
      </Canvas>
    </div>
  );
}

export default function Hero3D() {
  const [isIntersecting, setIsIntersecting] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Reduced motion check - se ejecuta una sola vez en mount
  const prefersReducedMotion = typeof window !== 'undefined' 
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches 
    : false;

  // Mobile check
  const isMobile = typeof window !== 'undefined'
    ? window.matchMedia('(max-width: 768px)').matches
    : false;

  // Derived state: compute shouldRender3D from existing state instead of separate state + effect
  const shouldRender3D = isIntersecting && !isMobile && !prefersReducedMotion;

  // Intersection Observer para lazy loading
  useEffect(() => {
    if (!containerRef.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsIntersecting(true);
          observer.disconnect();
        }
      },
      { rootMargin: '100px', threshold: 0 }
    );

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // Fallback estático para mobile, reduced motion, o mientras carga
  if (!shouldRender3D) {
    return <FallbackScene />;
  }

  return <Canvas3D />;
}
