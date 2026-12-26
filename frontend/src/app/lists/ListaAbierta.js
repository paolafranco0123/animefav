import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, Globe, Loader2, Lock, Trash2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { listasAPI } from '@/lib/api';
import { getFichas } from '@/lib/anilist';
import { colorLista, contarAnimes, nombreLista, porUltimoVisto } from '@/lib/listas';
import { useAccionLista, useCambiosEnListas, useOrdenFijo } from '@/lib/useListas';
import AvisoAnilist from '@/components/AvisoAnilist';
import { esDemo } from '@/components/AvisoDemo';
import BarraEpisodios from '@/components/BarraEpisodios';
import Boton from '@/components/Boton';
import Vineta from '@/components/Vineta';

const ORDENES = {
  recientes: { nombre: 'Añadidos hace poco', comparar: () => 0 }, // así llegan del backend
  vistos: { nombre: 'Vistos hace poco', comparar: porUltimoVisto },
  titulo: { nombre: 'Título', comparar: (a, b) => a.titulo.localeCompare(b.titulo, 'es') },
  progreso: { nombre: 'Más avanzados', comparar: (a, b) => b.avance - a.avance },
};
const sinAcentos = (texto) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const campo = 'min-h-11 min-w-0 px-3 bg-panel border-2 border-linea focus:border-white outline-none font-medium placeholder:text-humo';

// Se guarda al salir del campo o con Intro, no con cada cifra
function Episodios({ anime, total, onGuardar }) {
  const [borrador, setBorrador] = useState(null);
  const guardar = () => {
    if (borrador === null) return;
    setBorrador(null);
    if (borrador !== '') onGuardar(() => parseInt(borrador, 10) || 0);
  };
  return (
    <div className="flex items-center gap-1.5 font-bold">
      <input
        type="number"
        inputMode="numeric"
        aria-label={`Episodios vistos de ${anime.titulo}`}
        min={0}
        max={total || 9999}
        value={borrador ?? anime.episodios_vistos}
        onChange={(e) => setBorrador(e.target.value)}
        onBlur={guardar}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') setBorrador(null);
        }}
        className="w-14 min-h-11 bg-panel border-2 border-linea focus:border-white outline-none text-center [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
      <span className="text-humo">/{total || '?'}</span>
    </div>
  );
}

function Tarjeta({ anime, lista, otras, color, cambios }) {
  const { total, avance } = anime;
  const completada = lista.nombre === 'Completed';
  return (
    <article className="relative flex flex-col gap-3 min-w-0">
      <Vineta imagen={anime.imagen_portada} alt={anime.titulo} color={color} encuadre="center" className="aspect-[2/3]" />
      {total
        ? <BarraEpisodios titulo={anime.titulo} vistos={completada ? total : anime.episodios_vistos} total={total} tramos={13} className="h-4" />
        : <div className="h-4" /> /* mismo hueco, para que las tarjetas queden alineadas */}
      {/* El enlace se extiende a toda la tarjeta; los controles van por encima (z-10) */}
      <h2 className="font-black leading-tight line-clamp-2 min-h-[2.5em]">
        {anime.anilist_id ? (
          <Link href={`/anime/${anime.anilist_id}`} className="outline-none hover:text-rosa-claro after:absolute after:inset-0 focus-visible:after:outline-3 focus-visible:after:outline-sol focus-visible:after:outline-offset-4">
            {anime.titulo}
          </Link>
        ) : anime.titulo}
      </h2>
      <div className="relative z-10 mt-auto flex flex-col gap-2">
        {completada ? (
          <p className="flex items-center min-h-11 font-bold text-sol">{total || anime.episodios_vistos} episodios vistos</p>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Episodios anime={anime} total={total} onGuardar={(calcular) => cambios.guardarProgreso(lista, anime, calcular, total)} />
            <Boton
              variante="papel"
              className="px-3.5"
              disabled={Boolean(total) && anime.episodios_vistos >= total}
              aria-label={`Sumar un episodio a ${anime.titulo}`}
              onClick={() => cambios.guardarProgreso(lista, anime, (n) => n + 1, total)}
            >+1</Boton>
          </div>
        )}
        <div className="flex gap-2">
          <select
            value=""
            aria-label={`Mover ${anime.titulo} a otra lista`}
            onChange={(e) => cambios.mover(lista, anime, otras.find((l) => l.id_lista === Number(e.target.value)), total)}
            className={`${campo} flex-1 text-sm cursor-pointer`}
          >
            <option value="" disabled>{avance === 100 && !completada ? 'Terminado: mover a' : 'Mover a'}</option>
            {otras.map((l) => <option key={l.id_lista} value={l.id_lista}>{nombreLista(l.nombre)}</option>)}
          </select>
          <button type="button" onClick={() => cambios.quitar(lista, anime)} aria-label={`Quitar ${anime.titulo} de la lista`} className="grid place-items-center w-11 h-11 shrink-0 text-humo hover:text-tinta hover:bg-rosa transition-colors">
            <Trash2 size={18} />
          </button>
        </div>
      </div>
    </article>
  );
}

export default function ListaAbierta({ lista, listas }) {
  const { user } = useAuth();
  const router = useRouter();
  const [busqueda, setBusqueda] = useState('');
  const [orden, setOrden] = useState('recientes');
  const cambios = useCambiosEnListas(listas);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['lista-animes', lista.id_lista],
    queryFn: () => listasAPI.getAnimes(lista.id_lista).then((r) => r.data)
  });

  // El total de episodios no está en nuestra base de datos: se pide a AniList
  const ids = (data || []).map((a) => a.anilist_id).filter(Boolean).sort((a, b) => a - b);
  const { data: fichas, error: errorFichas, refetch: repetirFichas } = useQuery({
    queryKey: ['fichas', ids],
    queryFn: () => getFichas(ids),
    enabled: ids.length > 0,
    placeholderData: (anteriores) => anteriores
  });

  const privacidad = useAccionLista((publica) => listasAPI.setPrivacidad(lista.id_lista, publica), {
    exito: (publica) => (publica ? 'Ahora la lista es pública' : 'Ahora la lista es privada'),
    fallo: 'No se pudo cambiar la privacidad'
  });

  const animes = data?.map((a) => {
    const total = fichas?.[a.anilist_id]?.episodios || a.num_episodios || 0;
    return { ...a, total, avance: total ? Math.min(100, Math.round((a.episodios_vistos / total) * 100)) : 0 };
  });
  const visibles = useOrdenFijo(animes, ORDENES[orden].comparar, `${orden} ${Boolean(fichas)}`)
    ?.filter((a) => sinAcentos(a.titulo).includes(sinAcentos(busqueda.trim())));

  const color = colorLista(lista);
  const publica = Boolean(lista.publica);

  return (
    <>
      <button type="button" onClick={() => router.push('/lists')} aria-label="Volver a mis listas" className="inline-flex items-center gap-1 min-h-11 -ml-1 text-humo hover:text-white font-bold">
        <ChevronLeft size={20} aria-hidden="true" /> Mis listas
      </button>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 mt-1 mb-8">
        <div className="min-w-0">
          <h1 className="font-titulo text-3xl lg:text-5xl leading-tight break-words">{nombreLista(lista.nombre)}</h1>
          {color && <div className="h-2 w-28 mt-2" style={{ backgroundColor: color }} />}
          {data && <p className="mt-2 text-humo font-medium">{contarAnimes(animes.length)}</p>}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={publica}
          aria-label="Lista pública"
          title={esDemo(user) ? 'En modo demo las listas son siempre privadas' : publica ? 'Cualquiera puede verla en tu perfil' : 'Solo la ves tú'}
          disabled={privacidad.isPending || esDemo(user)}
          onClick={() => privacidad.mutate(!publica)}
          className={`inline-flex items-center gap-2 min-h-11 px-4 border-2 font-bold transition-colors disabled:opacity-50 ${publica ? 'bg-white border-white text-tinta' : 'border-linea text-humo hover:text-white hover:border-white'}`}
        >
          {publica ? <Globe size={18} aria-hidden="true" /> : <Lock size={18} aria-hidden="true" />}
          {publica ? 'Pública' : 'Privada'}
        </button>
      </div>

      {errorFichas && <div className="mb-8"><AvisoAnilist error={errorFichas} onReintentar={repetirFichas} /></div>}

      {isLoading ? (
        <div className="flex justify-center py-20"><Loader2 size={32} className="text-rosa animate-spin" /></div>
      ) : error ? (
        <div className="py-14 text-center">
          <p className="font-bold mb-4">No se han podido cargar los animes de esta lista.</p>
          <Boton variante="papel" onClick={() => refetch()}>Reintentar</Boton>
        </div>
      ) : !animes.length ? (
        <Vineta color={color} className="h-72">
          <div className="absolute inset-0 grid place-content-center justify-items-center gap-4 p-6 text-center">
            <p className="font-titulo text-xl">Esta lista está vacía</p>
            <Link href="/search" className="inline-flex items-center min-h-11 px-5 bg-rosa text-tinta font-black hover:bg-rosa-claro">Buscar anime</Link>
          </div>
        </Vineta>
      ) : (
        <>
          <div className="flex flex-wrap gap-3 mb-8">
            <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar en esta lista" placeholder="Buscar en esta lista" className={`${campo} flex-1 basis-56`} />
            <select value={orden} onChange={(e) => setOrden(e.target.value)} aria-label="Ordenar" className={`${campo} flex-1 basis-full sm:flex-none sm:basis-auto cursor-pointer`}>
              {Object.entries(ORDENES).map(([clave, { nombre }]) => <option key={clave} value={clave}>{nombre}</option>)}
            </select>
          </div>
          {visibles.length === 0 && <p className="py-14 text-center text-humo font-bold">Ningún anime de esta lista coincide con «{busqueda.trim()}».</p>}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-5 gap-y-12">
            {visibles.map((anime) => (
              <Tarjeta key={anime.id_anime} anime={anime} lista={lista} otras={listas.filter((l) => l.id_lista !== lista.id_lista)} color={color} cambios={cambios} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
