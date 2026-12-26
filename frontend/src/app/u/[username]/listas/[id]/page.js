'use client';

import { useQuery } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, Loader2 } from 'lucide-react';
import { perfilesAPI } from '@/lib/api';
import { nombreLista } from '@/lib/listas';

export default function ListaPublicaPage() {
  const { username, id } = useParams();
  const { data: lista, isLoading, error } = useQuery({
    queryKey: ['lista-publica', username, id],
    queryFn: () => perfilesAPI.getLista(username, id).then(r => r.data),
    staleTime: 0 // su dueño puede hacerla privada en cualquier momento
  });

  if (isLoading) return (
    <main className="min-h-screen bg-gray-950 flex items-center justify-center">
      <Loader2 size={32} className="text-rose-500 animate-spin" />
    </main>
  );

  if (error || !lista) return (
    <main className="min-h-screen bg-gray-950 flex flex-col items-center justify-center gap-4 px-4">
      <p className="text-white text-lg font-bold">
        {[400, 404].includes(error?.response?.status) ? 'Esta lista no existe o es privada' : 'No se ha podido cargar la lista'}
      </p>
      <Link href={`/u/${username}`} className="text-rose-400 hover:text-rose-300 text-sm">Ver el perfil de @{username}</Link>
    </main>
  );

  return (
    <main className="min-h-screen bg-gray-950">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link href={`/u/${username}`} className="inline-flex items-center gap-1 text-gray-500 hover:text-white text-sm mb-4 transition-colors">
          <ChevronLeft size={16} /> @{username}
        </Link>
        <h1 className="text-2xl font-black text-white break-words">{nombreLista(lista.nombre)}</h1>
        <p className="text-gray-500 text-sm mb-8">{lista.animes.length} {lista.animes.length === 1 ? 'anime' : 'animes'}</p>

        {lista.animes.length === 0 ? (
          <p className="text-gray-600 text-sm text-center py-12">Esta lista está vacía</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {lista.animes.map((anime) => {
              const tarjeta = (
                <div className="h-full bg-gray-900 rounded-xl overflow-hidden border border-gray-800 hover:border-gray-700 transition-colors">
                  <div className="aspect-[2/3] bg-gray-800">
                    {anime.imagen_portada && <img src={anime.imagen_portada} alt="" className="w-full h-full object-cover" />}
                  </div>
                  <h2 className="p-3 text-white text-xs font-semibold line-clamp-2 leading-tight">{anime.titulo}</h2>
                </div>
              );
              return anime.anilist_id
                ? <Link key={anime.id_anime} href={`/anime/${anime.anilist_id}`}>{tarjeta}</Link>
                : <div key={anime.id_anime}>{tarjeta}</div>;
            })}
          </div>
        )}
      </div>
    </main>
  );
}
