import { Suspense } from 'react';
import CeldasClient from './CeldasClient';

export default function CeldasPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-[60vh]"><div className="animate-spin rounded-full h-12 w-12 border-4 border-azul-acero border-t-transparent"></div></div>}>
      <CeldasClient />
    </Suspense>
  );
}