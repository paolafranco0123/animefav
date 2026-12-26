'use client';

import { useQuery } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { perfilesAPI } from '@/lib/api';
import { contarAnimes, nombreLista } from '@/lib/listas';
import Pagina, { Cargando, Titulo, Vacio, Volver } from '@/components/Pagina';
import Vineta from '@/components/Vineta';

export default function ListaPublicaPage() {
  const { username, id } = useParams();
  const { data: lista, isLoading, error } = useQuery({
    queryKey: ['lista-publica', username, id],
    queryFn: () => perfilesAPI.getLista(username, id).then((r) => r.data),
    staleTime: 0 // su dueño puede hacerla privada en cualquier momento
  });

  if (isLoading) return <Pagina><Cargando /></Pagina>;
  if (error || !lista) return (
    <Pagina>
      <Vacio titulo={[400, 404].includes(error?.response?.status) ? 'Esta lista no existe o es privada' : 'No se ha podido cargar la lista'}>
        <Link href={`/u/${username}`} className="enlace">Ver el perfil de @{username}</Link>
      </Vacio>
    </Pagina>
  );

  return (
    <Pagina>
      <Volver href={`/u/${username}`}>@{username}</Volver>
      <Titulo className="mt-1">{nombreLista(lista.nombre)}</Titulo>
      <p className="mt-2 mb-8 text-humo font-medium">{contarAnimes(lista.animes.length)}</p>

      {lista.animes.length === 0 ? <Vacio titulo="Esta lista está vacía" /> : (
        <ul className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-x-5 gap-y-8">
          {lista.animes.map((anime) => (
            <li key={anime.id_anime} className="relative flex flex-col gap-2 min-w-0">
              <Vineta imagen={anime.imagen_portada} encuadre="center" className="aspect-[2/3]" />
              <h2 className="font-black leading-tight line-clamp-2">
                {anime.anilist_id ? <Link href={`/anime/${anime.anilist_id}`} className="enlace-tarjeta">{anime.titulo}</Link> : anime.titulo}
              </h2>
            </li>
          ))}
        </ul>
      )}
    </Pagina>
  );
}
