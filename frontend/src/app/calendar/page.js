'use client';

import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { listasAPI } from '@/lib/api';
import { getEmisiones } from '@/lib/anilist';
import { leerEmision } from '@/lib/useDatosAnime';
import AvisoAnilist from '@/components/AvisoAnilist';
import AvisoEmision from '@/components/AvisoEmision';
import Pagina, { Cargando, Titulo, Vacio } from '@/components/Pagina';

const formato = (opciones) => {
  const intl = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', ...opciones });
  return (fecha) => intl.format(new Date(fecha));
};
const diaDe = formato({ weekday: 'long', day: 'numeric', month: 'long' });
const horaDe = formato({ hour: '2-digit', minute: '2-digit' });
const SIN_FECHA = 'Sin fecha';

// Los animes de «Watching» que están en emisión, con los episodios que lleva vistos el usuario
async function pedirCalendario() {
  const { data: listas } = await listasAPI.getAll();
  const viendo = listas.find(l => l.nombre === 'Watching');
  if (!viendo) return [];
  const { data: animes } = await listasAPI.getAnimes(viendo.id_lista);
  const vistos = new Map(animes.filter(a => a.anilist_id).map(a => [a.anilist_id, a.episodios_vistos]));
  const emisiones = await getEmisiones([...vistos.keys()]);
  return emisiones.map(e => ({ ...e, episodios_vistos: vistos.get(e.anilist_id) }));
}

// Los próximos episodios por días, del más cercano al más lejano. Los que no tienen fecha, al final.
const porDias = (animes) => {
  const dias = new Map();
  const orden = (a) => (a.proxima_emision ? new Date(a.proxima_emision).getTime() : Infinity);
  for (const anime of [...animes].sort((a, b) => (orden(a) < orden(b) ? -1 : 1))) {
    const dia = !anime.proxima_emision ? SIN_FECHA : diaDe(anime.proxima_emision) === diaDe(Date.now()) ? 'Hoy' : diaDe(anime.proxima_emision);
    dias.set(dia, [...(dias.get(dia) || []), anime]);
  }
  return [...dias];
};

function Emision({ anime }) {
  const { proximo_episodio: proximo } = anime;
  const { aviso } = leerEmision(anime, anime.episodios_vistos);
  return (
    <article className="relative flex min-w-0 bg-panel border-4 border-white">
      {anime.imagen && <img src={anime.imagen} alt="" className="w-24 h-36 object-cover shrink-0 border-r-4 border-white" />}
      <div className="flex-1 min-w-0 flex flex-col items-start gap-2 p-3">
        {anime.proxima_emision && <p className="font-titulo text-2xl leading-none">{horaDe(anime.proxima_emision)}</p>}
        <h3 className="font-black leading-tight line-clamp-2"><Link href={`/anime/${anime.anilist_id}`} className="enlace-tarjeta">{anime.titulo}</Link></h3>
        {proximo && <p className="text-sm text-humo font-medium">Episodio {proximo}</p>}
        <div className="mt-auto">
          {aviso?.pendiente ? <AvisoEmision aviso={aviso} /> : proximo && <p className="text-sm font-bold">Al día</p>}
        </div>
      </div>
    </article>
  );
}

export default function CalendarPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [user, loading, router]);

  const { data: animes = [], isLoading, error, refetch } = useQuery({
    queryKey: ['calendario'],
    queryFn: pedirCalendario,
    enabled: !!user
  });

  if (loading || !user) return null;

  return (
    <Pagina>
      <Titulo className="">Calendario</Titulo>
      <p className="mt-2 mb-8 text-humo font-medium">Los próximos episodios de lo que estás viendo, con la hora de España.</p>
      {isLoading ? <Cargando />
        : error ? <AvisoAnilist error={error} onReintentar={refetch} />
        : animes.length === 0 ? (
          <Vacio titulo="No tienes animes en emisión">
            <p className="text-humo font-medium">Los de tu lista «Viendo» que estén en emisión aparecerán aquí.</p>
            <Link href="/search" className="enlace">Buscar anime</Link>
          </Vacio>
        ) : (
          <div className="grid gap-10">
            {porDias(animes).map(([dia, emisiones]) => (
              <section key={dia}>
                <h2 className="mb-4 font-titulo text-xl lg:text-2xl leading-tight first-letter:uppercase">{dia}</h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {emisiones.map((anime) => <Emision key={anime.anilist_id} anime={anime} />)}
                </div>
              </section>
            ))}
          </div>
        )}
    </Pagina>
  );
}
