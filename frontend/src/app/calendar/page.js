'use client';

import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { listasAPI } from '@/lib/api';
import { getEmisiones } from '@/lib/anilist';
import AvisoAnilist from '@/components/AvisoAnilist';
import { useRouter } from 'next/navigation';
import { Loader2, Clock, Tv } from 'lucide-react';

const ZONA = 'Europe/Madrid';
const DIAS_SEMANA = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo', 'sin fecha'];
const diaDe = (iso) =>
  iso ? new Intl.DateTimeFormat('es-ES', { weekday: 'long', timeZone: ZONA }).format(new Date(iso)) : 'sin fecha';
const horaDe = (iso) =>
  new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: ZONA }).format(new Date(iso));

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

  // Agrupar por día de emisión
  const porDia = DIAS_SEMANA.reduce((acc, dia) => {
    const items = animes.filter(a => diaDe(a.proxima_emision) === dia);
    if (items.length > 0) acc[dia] = items;
    return acc;
  }, {});

  return (
    <main className="min-h-screen bg-gray-950">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        <div className="flex items-center gap-3 mb-8">
          <Tv size={22} className="text-rose-500" />
          <h1 className="text-2xl font-black text-white">Calendario de emisiones</h1>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-20">
            <Loader2 size={32} className="text-rose-500 animate-spin" />
          </div>
        ) : error ? (
          <AvisoAnilist error={error} onReintentar={refetch} />
        ) : animes.length === 0 ? (
          <div className="text-center py-20">
            <Tv size={48} className="text-gray-700 mx-auto mb-4" />
            <p className="text-gray-500 font-medium">No tienes animes en emisión</p>
            <p className="text-gray-700 text-sm mt-1">Añade animes a tu lista "Watching" para verlos aquí</p>
          </div>
        ) : (
          <div className="space-y-8">
            {Object.entries(porDia).map(([dia, items]) => (
              <div key={dia}>
                <div className="flex items-center gap-3 mb-4">
                  <h2 className="text-white font-bold capitalize">{dia}</h2>
                  <div className="flex-1 h-px bg-gray-800" />
                  <span className="text-gray-600 text-xs">{items.length} anime{items.length > 1 ? 's' : ''}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {items.map(anime => (
                    <div key={anime.anilist_id} className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden flex gap-3 p-3 hover:border-gray-700 transition-colors">
                      <img
                        src={anime.imagen}
                        alt={anime.titulo}
                        className="w-14 h-20 object-cover rounded-lg shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <h3 className="text-white text-sm font-semibold line-clamp-2 leading-tight mb-2">{anime.titulo}</h3>
                        {anime.proxima_emision && (
                          <div className="flex items-center gap-1 text-gray-500 text-xs mb-1">
                            <Clock size={11} />
                            <span>Ep. {anime.proximo_episodio} · {horaDe(anime.proxima_emision)} (España)</span>
                          </div>
                        )}
                        <div className="flex items-center gap-1 text-gray-500 text-xs mb-2">
                          <Tv size={11} />
                          <span>{anime.episodios_vistos}/{anime.episodios || '?'} eps</span>
                        </div>
                        {anime.score && (
                          <div className="inline-flex items-center gap-1 bg-yellow-400/10 text-yellow-400 text-xs font-bold px-2 py-0.5 rounded-lg">
                            ★ {anime.score}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}