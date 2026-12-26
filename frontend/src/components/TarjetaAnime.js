import Link from 'next/link';
import { Plus, Star } from 'lucide-react';
import Vineta from './Vineta';

// Un anime de AniList: portada con su nota media y, en la esquina, el botón para añadirlo a una lista
export default function TarjetaAnime({ anime, onAnadir, className = '' }) {
  const { anilist_id: id, titulo, imagen, imagen_grande: grande, score, episodios } = anime;
  return (
    <article className={`relative flex flex-col gap-2 min-w-0 ${className}`}>
      <Vineta imagen={grande || imagen} alt="" encuadre="center" className="aspect-[2/3]">
        {score > 0 && (
          <p className="absolute top-0 right-0 flex items-center gap-1 bg-tinta px-2 py-1 text-sm font-black">
            <Star size={13} fill="currentColor" className="text-sol" aria-hidden="true" /><span className="sr-only">Nota media </span>{score}
          </p>
        )}
        {onAnadir && (
          <button
            type="button"
            onClick={() => onAnadir(anime)}
            aria-label={`Añadir ${titulo} a una lista`}
            className="absolute z-10 right-0 bottom-0 grid place-items-center w-12 h-12 bg-rosa text-tinta border-t-4 border-l-4 border-white hover:bg-rosa-claro transition-colors focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-tinta"
          >
            <Plus size={22} strokeWidth={3} aria-hidden="true" />
          </button>
        )}
      </Vineta>
      {/* El enlace se extiende a toda la tarjeta; el botón va por encima (z-10) */}
      <h3 className="font-black leading-tight line-clamp-2">
        <Link href={`/anime/${id}`} className="enlace-tarjeta">{titulo}</Link>
      </h3>
      {episodios > 0 && <p className="-mt-1 text-sm text-humo font-medium">{episodios} {episodios === 1 ? 'episodio' : 'episodios'}</p>}
    </article>
  );
}
