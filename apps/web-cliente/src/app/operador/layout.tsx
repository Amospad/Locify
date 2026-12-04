import { Suspense } from 'react';
import Navbar from '@/components/layout/Navbar';

export default function OperadorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="operador-shell min-h-screen flex flex-col">
      <Suspense fallback={<div className="h-16 animate-pulse bg-gray-100" />}>
        <Navbar />
      </Suspense>
      <main className="flex-1">{children}</main>
    </div>
  );
}
