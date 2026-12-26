'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { listasAPI } from '@/lib/api';
import { nombreLista, ordenarListas } from '@/lib/listas';
import { buscar, getTemporada, getTop } from '@/lib/anilist';
import AnadirALista from '@/components/AnadirALista';
import AvisoAnilist from '@/components/AvisoAnilist';
import Boton from '@/components/Boton';
import Pagina, { Cabecera, Cargando, Titulo } from '@/components/Pagina';
import TarjetaAnime from '@/components/TarjetaAnime';
import SigueViendo from './SigueViendo';

const EN_PORTADA = 12;

// En el móvil, una fila que se desliza; en pantallas grandes, una cuadrícula
const CARRIL = 'flex gap-4 overflow-x-auto snap-x -mx-5 px-5 pb-3 sm:mx-0 sm:px-0 sm:pb-0 sm:overflow-visible sm:grid sm:grid-cols-4 lg:grid-cols-6 sm:gap-x-5 sm:gap-y-8';
const EN_CARRIL = 'w-36 shrink-0 snap-start scroll-ml-5 sm:w-auto';

function Carril({ consulta: { data, isLoading, error, refetch }, onAnadir }) {
  if (error) return <AvisoAnilist error={error} onReintentar={refetch} />;
  return (
    <div className={CARRIL}>
      {isLoading
        ? Array.from({ length: EN_PORTADA }, (_, i) => <div key={i} className={`${EN_CARRIL} aspect-[2/3] bg-panel border-4 border-linea animate-pulse`} />)
        : data?.slice(0, EN_PORTADA).map((anime) => <TarjetaAnime key={anime.anilist_id} anime={anime} onAnadir={onAnadir} className={EN_CARRIL} />)}
    </div>
  );
}

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [texto, setTexto] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [elegido, setElegido] = useState(null); // el anime que se va a añadir a una lista

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [user, loading, router]);

  const top = useQuery({ queryKey: ['top-anime'], queryFn: () => getTop(), enabled: !!user });
  const temporada = useQuery({ queryKey: ['current-season'], queryFn: () => getTemporada(), enabled: !!user });
  const resultados = useQuery({ queryKey: ['search-home', busqueda], queryFn: () => buscar(busqueda), enabled: busqueda.length > 2 });
  const { data } = useQuery({ queryKey: ['listas'], queryFn: () => listasAPI.getAll().then((r) => r.data), enabled: !!user });

  if (loading || !user) return null;
  const listas = data ? ordenarListas(data) : [];

  return (
    <Pagina>
      <Titulo>こんにちは、{user.nombre}</Titulo>

      <form role="search" onSubmit={(e) => { e.preventDefault(); setBusqueda(texto.trim()); }} className="flex gap-3 max-w-2xl">
        <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Buscar anime" placeholder="Busca cualquier anime..." className="campo flex-1" />
        <Boton type="submit">Buscar</Boton>
      </form>
      {busqueda.length > 2 && (
        <section aria-labelledby="resultados" className="mt-10">
          <Cabecera id="resultados" titulo={`Resultados para «${busqueda}»`}>
            <button type="button" onClick={() => { setBusqueda(''); setTexto(''); }} className="enlace min-h-11">Cerrar</button>
          </Cabecera>
          {resultados.isLoading ? <Cargando />
            : resultados.data?.length === 0 ? <p className="text-humo font-medium">No se encontraron resultados</p>
            : <Carril consulta={resultados} onAnadir={setElegido} />}
        </section>
      )}

      <SigueViendo listas={listas} />

      <section aria-labelledby="mis-listas" className="mt-14">
        <Cabecera id="mis-listas" titulo="Mis listas"><Link href="/lists" className="enlace">Ver todas</Link></Cabecera>
        <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {listas.filter((l) => l.tipo === 'predeterminada').map((lista) => (
            <li key={lista.id_lista} className="min-w-0 max-sm:last:col-span-2">
              <Link href={`/lists?open=${lista.id_lista}`} className="group flex flex-col gap-3 h-full p-4 sm:flex-row sm:items-end sm:justify-between bg-panel border-4 border-white hover:bg-white hover:text-tinta transition-colors">
                <span className="font-titulo leading-tight min-w-0">{nombreLista(lista.nombre)}</span>
                <span className="font-titulo text-3xl leading-none text-rosa-claro group-hover:text-tinta">{lista.total_animes || 0}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="top" className="mt-14">
        <Cabecera id="top" titulo="Los mejor valorados"><Link href="/search" className="enlace">Buscar más</Link></Cabecera>
        <Carril consulta={top} onAnadir={setElegido} />
      </section>

      <section aria-labelledby="temporada" className="mt-14">
        <Cabecera id="temporada" titulo="Esta temporada"><Link href="/calendar" className="enlace">Ver calendario</Link></Cabecera>
        <Carril consulta={temporada} onAnadir={setElegido} />
      </section>

      <AnadirALista anime={elegido} onCerrar={() => setElegido(null)} />
    </Pagina>
  );
}
