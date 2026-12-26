import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Check, ChevronLeft, Ellipsis, Globe, Loader2, Lock, Star } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { listasAPI, puntuacionesAPI } from '@/lib/api';
import { colorLista, contarAnimes, nombreLista, porUltimoVisto } from '@/lib/listas';
import { useDatosAnime } from '@/lib/useDatosAnime';
import { useAccionLista, useCambiosEnListas, useOrdenFijo } from '@/lib/useListas';
import AvisoEmision from '@/components/AvisoEmision';
import AvisoAnilist from '@/components/AvisoAnilist';
import { esDemo } from '@/components/AvisoDemo';
import BarraEpisodios from '@/components/BarraEpisodios';
import Boton from '@/components/Boton';
import Dialogo from '@/components/Dialogo';
import Vineta from '@/components/Vineta';
import Opciones from './Opciones';
import QueVeoHoy from './QueVeoHoy';

const ORDENES = {
  recientes: { nombre: 'Añadidos hace poco', comparar: () => 0 }, // así llegan del backend
  vistos: { nombre: 'Vistos hace poco', comparar: porUltimoVisto },
  titulo: { nombre: 'Título', comparar: (a, b) => a.titulo.localeCompare(b.titulo, 'es') },
  progreso: { nombre: 'Más avanzados', comparar: (a, b) => b.avance - a.avance },
  nota: { nombre: 'Tu nota', comparar: (a, b) => b.nota - a.nota },
};
const sinAcentos = (texto) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const campo = 'min-h-11 min-w-0 px-3 bg-panel border-2 border-linea focus:border-white outline-none font-medium placeholder:text-humo';

const SIN_AVISOS = ['Completed', 'Dropped']; // aquí no interesa que haya episodios nuevos

const estadoDe = ({ episodios_vistos: vistos, total, meta }, completada) => {
  if (completada) return `${total || vistos} episodios vistos`;
  if (!vistos) return meta ? `Sin empezar, ${meta} ${meta === 1 ? 'episodio' : 'episodios'}` : 'Sin empezar';
  return meta ? `Episodio ${vistos} de ${meta}` : `Episodio ${vistos}`;
};

const enPortada = 'absolute z-10 right-0 bottom-0 grid place-items-center w-14 h-14 lg:w-16 lg:h-16 bg-rosa text-tinta border-t-4 border-l-4 border-white font-black text-xl hover:bg-rosa-claro transition-colors focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-tinta';

function Tarjeta({ anime, lista, completado, color, cambios, onOpciones }) {
  const { total, meta, titulo } = anime;
  const completada = lista.nombre === 'Completed';
  const terminado = Boolean(total) && anime.episodios_vistos >= total;
  return (
    <article className="relative flex flex-col gap-2.5 min-w-0">
      <Vineta imagen={anime.imagen_portada} alt={titulo} color={color} encuadre="center" className="aspect-[2/3]">
        <div className="absolute inset-x-0 top-0 flex flex-wrap items-start justify-between">
          {!SIN_AVISOS.includes(lista.nombre) && <AvisoEmision aviso={anime.aviso} />}
          {anime.nota > 0 && (
            <p role="img" aria-label={`Tu nota: ${anime.nota}`} className="ml-auto flex items-center gap-1.5 bg-tinta px-2.5 py-1.5 font-titulo text-base leading-none">
              <Star size={14} fill="currentColor" aria-hidden="true" />{anime.nota}
            </p>
          )}
        </div>
        {!completada && (terminado ? (
          <button type="button" onClick={() => cambios.mover(lista, anime, completado, total)} aria-label={`Pasar ${titulo} a Completado`} title="Pasar a Completado" className={enPortada}><Check size={26} strokeWidth={3.5} aria-hidden="true" /></button>
        ) : (
          <button type="button" onClick={() => cambios.guardarProgreso(lista, anime, (n) => n + 1, total)} aria-label={`Sumar un episodio a ${titulo}`} className={enPortada}>+1</button>
        ))}
      </Vineta>
      {meta
        ? <BarraEpisodios titulo={titulo} vistos={completada ? meta : anime.episodios_vistos} total={meta} tramos={13} className="h-2.5" />
        : <div className="h-2.5" /> /* mismo hueco, para que las tarjetas queden alineadas */}
      <div className="flex items-start justify-between gap-1">
        <div className="min-w-0">
          {/* El enlace se extiende a toda la tarjeta; los botones van por encima (z-10) */}
          <h2 className="font-black leading-tight line-clamp-2">
            {anime.anilist_id ? (
              <Link href={`/anime/${anime.anilist_id}`} className="outline-none hover:text-rosa-claro after:absolute after:inset-0 focus-visible:after:outline-3 focus-visible:after:outline-sol focus-visible:after:outline-offset-4">
                {titulo}
              </Link>
            ) : titulo}
          </h2>
          <p className="mt-1 text-sm text-humo font-medium">{estadoDe(anime, completada)}</p>
        </div>
        <button type="button" onClick={onOpciones} aria-label={`Opciones de ${titulo}`} className="relative z-10 grid place-items-center w-11 h-11 -mt-2.5 -mr-2.5 shrink-0 text-humo hover:text-white">
          <Ellipsis size={22} aria-hidden="true" />
        </button>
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
  const dialogo = useRef(null);
  const [idOpciones, setIdOpciones] = useState(null); // el anime cuyas opciones están abiertas

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['lista-animes', lista.id_lista],
    queryFn: () => listasAPI.getAnimes(lista.id_lista).then((r) => r.data)
  });

  const { datosDe, cargado, error: errorFichas, refetch: repetirFichas } = useDatosAnime(data);

  const { data: notas } = useQuery({ queryKey: ['my-ratings'], queryFn: () => puntuacionesAPI.getMyRatings().then((r) => r.data) });

  const privacidad = useAccionLista((publica) => listasAPI.setPrivacidad(lista.id_lista, publica), {
    exito: (publica) => (publica ? 'Ahora la lista es pública' : 'Ahora la lista es privada'),
    fallo: 'No se pudo cambiar la privacidad'
  });

  const animes = data?.map((a) => {
    const datos = datosDe(a);
    return { ...a, ...datos, nota: notas?.find((n) => n.id_anime === a.id_anime)?.valor || 0, avance: datos.meta ? Math.min(100, Math.round((a.episodios_vistos / datos.meta) * 100)) : 0 };
  });
  const visibles = useOrdenFijo(animes, ORDENES[orden].comparar, `${orden} ${cargado} ${Boolean(notas)}`)
    ?.filter((a) => sinAcentos(a.titulo).includes(sinAcentos(busqueda.trim())));

  const conOpciones = animes?.find((a) => a.id_anime === idOpciones);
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
        <div className="flex flex-wrap gap-3">
        {lista.nombre === 'Plan to Watch' && animes?.length > 0 && (
          <QueVeoHoy animes={animes} onEmpezar={(anime) => cambios.mover(lista, anime, listas.find((l) => l.nombre === 'Watching'))} />
        )}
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
              <Tarjeta
                key={anime.id_anime}
                anime={anime}
                lista={lista}
                completado={listas.find((l) => l.nombre === 'Completed')}
                color={color}
                cambios={cambios}
                onOpciones={() => { setIdOpciones(anime.id_anime); dialogo.current.showModal(); }}
              />
            ))}
          </div>
        </>
      )}
      {/* Al cerrar se vacía, para que la próxima vez empiece con los episodios de ese momento */}
      <Dialogo ref={dialogo} titulo="Opciones del anime" cabecera="Opciones" onClose={() => setIdOpciones(null)}>
        {conOpciones && <Opciones anime={conOpciones} lista={lista} otras={listas.filter((l) => l !== lista)} cambios={cambios} cerrar={() => dialogo.current.close()} />}
      </Dialogo>
    </>
  );
}
