'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { puntuacionesAPI } from '@/lib/api';
import Boton from './Boton';
import { Cabecera, Vacio } from './Pagina';
import Vineta from './Vineta';

const AL_PRINCIPIO = 12;

// Los animes que ha puntuado, con su nota
export default function MisNotas() {
  const [todas, setTodas] = useState(false);
  const { data: notas } = useQuery({ queryKey: ['my-ratings'], queryFn: () => puntuacionesAPI.getMyRatings().then((r) => r.data) });
  if (!notas) return null;

  return (
    <section aria-labelledby="mis-notas">
      <Cabecera id="mis-notas" titulo={notas.length ? `Mis puntuaciones (${notas.length})` : 'Mis puntuaciones'} />
      {notas.length === 0 ? (
        <Vacio titulo="No has puntuado ningún anime">
          <p className="text-humo font-medium">Abre la ficha de uno que hayas visto y elige sus estrellas.</p>
          <Link href="/search" className="enlace">Buscar anime</Link>
        </Vacio>
      ) : (
        <>
          <ul className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-x-3 sm:gap-x-5 gap-y-6">
            {(todas ? notas : notas.slice(0, AL_PRINCIPIO)).map((n) => (
              <li key={n.id_puntuacion} className="relative flex flex-col gap-2 min-w-0">
                <Vineta imagen={n.imagen_portada} encuadre="center" className="aspect-[2/3]">
                  <p role="img" aria-label={`Tu nota: ${n.valor}`} className="absolute top-0 right-0 flex items-center gap-1.5 bg-tinta px-2 py-1.5 font-titulo text-base leading-none">
                    <Star size={14} fill="currentColor" aria-hidden="true" />{n.valor}
                  </p>
                </Vineta>
                <h3 className="text-sm sm:text-base font-black leading-tight line-clamp-2 break-words">
                  {n.anilist_id ? <Link href={`/anime/${n.anilist_id}`} className="enlace-tarjeta">{n.titulo}</Link> : n.titulo}
                </h3>
              </li>
            ))}
          </ul>
          {!todas && notas.length > AL_PRINCIPIO && <Boton variante="linea" onClick={() => setTodas(true)} className="mt-6">Ver todas</Boton>}
        </>
      )}
    </section>
  );
}
