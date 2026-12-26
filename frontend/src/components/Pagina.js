import Link from 'next/link';
import { ChevronLeft, Loader2 } from 'lucide-react';

// Marco común de las páginas
export default function Pagina({ ancho = 'max-w-6xl', children }) {
  return (
    <main className="min-h-screen bg-tinta text-white font-texto">
      <div className={`${ancho} mx-auto px-5 lg:px-8 pt-6 pb-16`}>{children}</div>
    </main>
  );
}

export const Titulo = ({ className = 'mb-6', ...props }) => <h1 className={`font-titulo text-3xl lg:text-5xl leading-tight break-words ${className}`} {...props} />;

// Cabecera de sección: título y, a la derecha, un enlace o un botón
export function Cabecera({ id, titulo, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-4">
      <h2 id={id} className="font-titulo text-xl lg:text-2xl leading-tight">{titulo}</h2>
      {children}
    </div>
  );
}

export const Volver = ({ href, children }) => (
  <Link href={href} className="inline-flex items-center gap-1 min-h-11 -ml-1 text-humo hover:text-white font-bold">
    <ChevronLeft size={20} aria-hidden="true" /> {children}
  </Link>
);

export const Cargando = () => <div role="status" aria-label="Cargando" className="flex justify-center py-20"><Loader2 size={32} className="text-rosa animate-spin" /></div>;

// Cuando todavía no hay nada que enseñar: qué falta y qué hacer
export function Vacio({ titulo, children }) {
  return (
    <div className="grid justify-items-center gap-3 border-4 border-linea bg-panel px-6 py-14 text-center">
      <p className="font-titulo text-xl leading-tight">{titulo}</p>
      {children}
    </div>
  );
}
