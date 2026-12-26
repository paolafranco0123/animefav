'use client';

import { useQuery } from '@tanstack/react-query';
import { getEmisiones, getFichas } from '@/lib/anilist';

const DIA = 24 * 60 * 60 * 1000;
const formato = (opciones) => new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', ...opciones });
const diaDe = (fecha) => formato({ dateStyle: 'short' }).format(fecha);

// «hoy», «mañana», «el viernes» o, si falta más de una semana, «el 3 ene»
function cuando(fecha, ahora) {
  if (diaDe(fecha) === diaDe(ahora)) return 'hoy';
  if (diaDe(fecha) === diaDe(new Date(ahora.getTime() + DIA))) return 'mañana';
  return `el ${formato(fecha - ahora < 6 * DIA ? { weekday: 'long' } : { day: 'numeric', month: 'short' }).format(fecha)}`;
}

export function leerEmision({ proximo_episodio: proximo, proxima_emision: iso }, vistos) {
  if (!proximo || !iso) return {};
  const fecha = new Date(iso);
  const ahora = new Date();
  const emitidos = fecha <= ahora ? proximo : proximo - 1; // la respuesta puede llevar un rato guardada
  const pendientes = emitidos - vistos;
  if (pendientes > 0) return { emitidos, aviso: { texto: `${pendientes} sin ver`, pendiente: true } };
  return { emitidos, aviso: fecha > ahora ? { texto: `Nuevo ${cuando(fecha, ahora)}` } : null };
}

// Lo que no está en nuestra base de datos y se pide a AniList: el total de episodios y la emisión.
// «meta» es con qué se compara el progreso: el total o, si no se sabe, los episodios emitidos.
export function useDatosAnime(animes = []) {
  const ids = animes.map((a) => a.anilist_id).filter(Boolean).sort((a, b) => a - b);
  const opciones = { enabled: ids.length > 0, placeholderData: (anteriores) => anteriores };
  const { data: fichas, error, refetch } = useQuery({ queryKey: ['fichas', ids], queryFn: () => getFichas(ids), ...opciones });
  // Si falla, solo faltan los avisos de episodios nuevos: no hace falta decir nada.
  const { data: emisiones } = useQuery({ queryKey: ['emisiones', ids], queryFn: () => getEmisiones(ids), ...opciones });

  const datosDe = (anime) => {
    const total = fichas?.[anime.anilist_id]?.episodios || anime.num_episodios || 0;
    const emision = emisiones?.find((e) => e.anilist_id === anime.anilist_id);
    const { emitidos = 0, aviso = null } = emision ? leerEmision(emision, anime.episodios_vistos) : {};
    return { total, emitidos, aviso, meta: total || emitidos };
  };
  return { datosDe, cargado: Boolean(fichas), error, refetch };
}
