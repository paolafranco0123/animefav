'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, Plus, Star } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { animesAPI } from '@/lib/api';
import { getAnime } from '@/lib/anilist';
import AnadirALista from '@/components/AnadirALista';
import AvisoAnilist from '@/components/AvisoAnilist';
import Boton from '@/components/Boton';
import { SeccionForo } from '@/components/Foro';
import Pagina, { Cabecera, Cargando, Titulo } from '@/components/Pagina';
import Vineta from '@/components/Vineta';
import MiNota from './MiNota';
import Resenias from './Resenias';

const fechaLarga = (fecha) => new Date(fecha).toLocaleDateString('es-ES', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

export default function AnimeDetailPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const anilistId = useParams()?.id;
  const cliente = useQueryClient();
  const [anadiendo, setAnadiendo] = useState(false);

  // La ficha la ve cualquiera; para puntuar, reseñar o guardar en listas hace falta sesión.
  const conSesion = (accion) => (user ? accion() : router.push('/login'));

  const { data: anime, isLoading, error, refetch } = useQuery({
    queryKey: ['anime', anilistId],
    queryFn: () => getAnime(anilistId),
    enabled: !!anilistId
  });

  // Id del anime en nuestra base de datos, o null si nadie lo ha usado todavía
  const { data: animeId, error: errorId, refetch: refetchId } = useQuery({
    queryKey: ['local-anime-id', anilistId],
    queryFn: () => animesAPI.getGuardado(anilistId).then((r) => r.data.animeId),
    enabled: !!anime
  });

  // Se guarda al puntuarlo, reseñarlo, añadirlo a una lista o abrir un hilo, no por visitar su ficha
  const asegurarGuardado = async () => {
    if (animeId) return animeId;
    const { data } = await animesAPI.guardar(anime);
    cliente.setQueryData(['local-anime-id', anilistId], data.animeId);
    return data.animeId;
  };

  const volver = (
    <button type="button" onClick={() => router.back()} className="inline-flex items-center gap-1 min-h-11 -ml-1 mb-2 text-humo hover:text-white font-bold">
      <ChevronLeft size={20} aria-hidden="true" /> Volver
    </button>
  );

  if (loading || isLoading) return <Pagina><Cargando /></Pagina>;
  if (!anime) return (
    <Pagina>
      {volver}
      <Titulo>No se pudo cargar este anime</Titulo>
      <AvisoAnilist error={error} onReintentar={error?.tipo === 'no-encontrado' ? undefined : refetch} />
    </Pagina>
  );

  const datos = [
    ['Tipo', anime.tipo],
    ['Estado', anime.estado],
    ['Estreno', anime.fecha_estreno && fechaLarga(anime.fecha_estreno)],
    ['Temporada', anime.temporada],
    ['Duración', anime.duracion && `${anime.duracion} por episodio`],
    ['Estudio', anime.estudios.join(', ')],
    ['Basado en', anime.fuente],
    ['Contenido adulto', anime.adulto && 'Sí'],
  ].filter(([, valor]) => valor);
  const relacionados = anime.relacionados.slice(0, 6);

  return (
    <Pagina>
      {volver}
      <header className="grid grid-cols-[9rem_minmax(0,1fr)] sm:grid-cols-[14rem_minmax(0,1fr)] lg:grid-cols-[17rem_minmax(0,1fr)] gap-x-5 lg:gap-x-10 gap-y-5">
        <div className="col-span-2 sm:col-span-1 sm:col-start-2">
          <Titulo className="">{anime.titulo}</Titulo>
          {anime.titulo_ingles && anime.titulo_ingles !== anime.titulo && <p className="mt-2 text-humo font-medium">{anime.titulo_ingles}</p>}
        </div>
        <Vineta imagen={anime.imagen_grande} alt="" encuadre="center" className="aspect-[2/3] self-start sm:col-start-1 sm:row-start-1 sm:row-span-3" />
        <div className="grid gap-2 content-start sm:col-start-2 font-medium">
          {anime.score > 0 && (
            <p className="flex items-center gap-2">
              <Star size={24} fill="currentColor" className="text-sol" aria-hidden="true" />
              <span className="font-titulo text-2xl leading-none">{anime.score}</span>
              <span className="text-sm text-humo">en AniList</span>
            </p>
          )}
          {anime.episodios > 0 && <p>{anime.episodios} {anime.episodios === 1 ? 'episodio' : 'episodios'}</p>}
          {anime.generos.length > 0 && <p className="text-humo">{anime.generos.join(', ')}</p>}
          <Boton onClick={() => conSesion(() => setAnadiendo(true))} className="mt-3 sm:justify-self-start"><Plus size={20} strokeWidth={3} aria-hidden="true" /> Añadir a lista</Boton>
        </div>
        <div className="col-span-2 sm:col-span-1 sm:col-start-2 grid gap-5 content-start">
          {user
            ? <MiNota anilistId={anilistId} animeId={animeId} asegurarGuardado={asegurarGuardado} />
            : <p className="font-medium"><Link href="/login" className="enlace">Inicia sesión</Link> para puntuar este anime, escribir una reseña o añadirlo a tus listas.</p>}
        </div>
      </header>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_20rem] gap-12 mt-12">
        <div className="grid gap-12 content-start min-w-0">
          {anime.sinopsis && (
            <section aria-labelledby="sinopsis">
              <Cabecera id="sinopsis" titulo="Sinopsis" />
              <p className="max-w-[70ch] font-medium leading-relaxed whitespace-pre-line">{anime.sinopsis}</p>
            </section>
          )}
          {anime.trailer && (
            <section aria-labelledby="trailer">
              <Cabecera id="trailer" titulo="Tráiler" />
              <iframe src={anime.trailer} title={`Tráiler de ${anime.titulo}`} className="w-full aspect-video border-4 border-white bg-panel" allowFullScreen allow="autoplay" />
            </section>
          )}
          <Resenias key={anilistId} anilistId={anilistId} animeId={animeId} asegurarGuardado={asegurarGuardado} conSesion={conSesion} />
          <SeccionForo key={`foro-${anilistId}`} anilistId={anilistId} animeId={animeId} errorId={errorId} onReintentarId={refetchId} asegurarGuardado={asegurarGuardado} />
        </div>

        <aside className="grid gap-12 content-start min-w-0">
          <section aria-labelledby="informacion">
            <Cabecera id="informacion" titulo="Información" />
            <dl className="grid gap-3">
              {datos.map(([nombre, valor]) => (
                <div key={nombre} className="flex justify-between gap-4 pb-3 border-b-2 border-linea font-medium">
                  <dt className="text-humo shrink-0">{nombre}</dt>
                  <dd className="text-right min-w-0 break-words">{valor}</dd>
                </div>
              ))}
            </dl>
          </section>
          {relacionados.length > 0 && (
            <section aria-labelledby="relacionados">
              <Cabecera id="relacionados" titulo="Relacionados" />
              <ul className="grid gap-2">
                {relacionados.map((r) => (
                  <li key={r.anilist_id}>
                    <Link href={`/anime/${r.anilist_id}`} className="group block p-3 bg-panel hover:bg-white hover:text-tinta transition-colors">
                      <span className="block font-bold leading-tight break-words">{r.titulo}</span>
                      <span className="block mt-1 text-sm font-medium text-humo group-hover:text-tinta">{r.relacion}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>

      <AnadirALista anime={anadiendo ? anime : null} onCerrar={() => setAnadiendo(false)} />
    </Pagina>
  );
}
