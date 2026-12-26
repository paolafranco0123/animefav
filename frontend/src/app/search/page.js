'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { SlidersHorizontal, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { buscar } from '@/lib/anilist';
import AnadirALista from '@/components/AnadirALista';
import AvisoAnilist from '@/components/AvisoAnilist';
import Boton from '@/components/Boton';
import Pagina, { Cargando, Titulo, Vacio } from '@/components/Pagina';
import TarjetaAnime from '@/components/TarjetaAnime';

const opcion = (valor, texto = String(valor)) => ({ valor: String(valor), texto });
const FILTROS = [
  { clave: 'tipo', nombre: 'Tipo', todos: 'Todos', opciones: [opcion('TV'), opcion('MOVIE', 'Película'), opcion('OVA'), opcion('SPECIAL', 'Especial'), opcion('ONA')] },
  { clave: 'estado', nombre: 'Estado', todos: 'Todos', opciones: [opcion('RELEASING', 'En emisión'), opcion('FINISHED', 'Finalizado'), opcion('NOT_YET_RELEASED', 'Próximamente')] },
  { clave: 'anio', nombre: 'Año', todos: 'Todos', opciones: Array.from({ length: 35 }, (_, i) => opcion(new Date().getFullYear() - i)) },
  { clave: 'puntuacionMin', nombre: 'Nota mínima', todos: 'Sin mínimo', opciones: [9, 8, 7, 6, 5].map((n) => opcion(n, `${n} o más`)) },
  { clave: 'genero', nombre: 'Género', todos: 'Todos', opciones: ['Action', 'Adventure', 'Comedy', 'Drama', 'Fantasy', 'Horror', 'Mecha', 'Music', 'Mystery', 'Psychological', 'Romance', 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller'].map((g) => opcion(g)) },
];
const SIN_FILTROS = Object.fromEntries(FILTROS.map(({ clave }) => [clave, '']));
const MINIMO = 3; // letras para buscar

export default function SearchPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [texto, setTexto] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtros, setFiltros] = useState(SIN_FILTROS);
  const [verFiltros, setVerFiltros] = useState(false);
  const [elegido, setElegido] = useState(null); // el anime que se va a añadir a una lista

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [user, loading, router]);

  const activos = FILTROS.filter(({ clave }) => filtros[clave]);
  const puedeBuscar = busqueda.length >= MINIMO || (!busqueda && activos.length > 0);
  const { data: animes, isLoading, error, refetch } = useQuery({
    queryKey: ['search', busqueda, filtros],
    queryFn: () => buscar(busqueda, filtros),
    enabled: puedeBuscar
  });
  const cambiar = (clave, valor) => setFiltros((antes) => ({ ...antes, [clave]: valor }));

  if (loading || !user) return null;

  return (
    <Pagina>
      <Titulo>Buscar anime</Titulo>

      <form role="search" onSubmit={(e) => { e.preventDefault(); setBusqueda(texto.trim()); }} className="flex flex-wrap gap-3">
        <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Título" placeholder="Busca por título..." className="campo flex-1 basis-full sm:basis-64" />
        <Boton type="submit" className="flex-1 sm:flex-none">Buscar</Boton>
        <Boton variante={verFiltros ? 'papel' : 'linea'} aria-expanded={verFiltros} aria-controls="filtros" onClick={() => setVerFiltros(!verFiltros)} className="flex-1 sm:flex-none">
          <SlidersHorizontal size={18} aria-hidden="true" /> Filtros{activos.length > 0 && ` (${activos.length})`}
        </Boton>
      </form>

      <div id="filtros" hidden={!verFiltros} className="mt-4 p-5 bg-panel border-4 border-white">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {FILTROS.map(({ clave, nombre, todos, opciones }) => (
            <label key={clave} className="grid gap-1.5 min-w-0 font-bold last:col-span-2 lg:last:col-span-1">
              {nombre}
              <select value={filtros[clave]} onChange={(e) => cambiar(clave, e.target.value)} className="campo w-full bg-tinta cursor-pointer">
                <option value="">{todos}</option>
                {opciones.map(({ valor, texto: t }) => <option key={valor} value={valor}>{t}</option>)}
              </select>
            </label>
          ))}
        </div>
      </div>

      {activos.length > 0 && (
        <ul aria-label="Filtros activos" className="flex flex-wrap items-center gap-2 mt-4">
          {activos.map(({ clave, nombre, opciones }) => (
            <li key={clave}>
              <button type="button" onClick={() => cambiar(clave, '')} aria-label={`Quitar el filtro ${nombre}`} className="inline-flex items-center gap-2 min-h-11 px-3 bg-white text-tinta font-bold hover:bg-rosa transition-colors">
                {nombre}: {opciones.find((o) => o.valor === filtros[clave])?.texto} <X size={16} strokeWidth={3} aria-hidden="true" />
              </button>
            </li>
          ))}
          <li><button type="button" onClick={() => setFiltros(SIN_FILTROS)} className="enlace ml-2">Quitar todos</button></li>
        </ul>
      )}

      <div className="mt-8" aria-live="polite">
        {!puedeBuscar ? (
          <Vacio titulo={busqueda ? 'Escribe un poco más' : '¿Qué te apetece ver?'}>
            <p className="text-humo font-medium">{busqueda ? `Hacen falta al menos ${MINIMO} letras para buscar.` : 'Busca por título o usa los filtros.'}</p>
          </Vacio>
        ) : isLoading ? <Cargando />
          : error ? <AvisoAnilist error={error} onReintentar={refetch} />
          : !animes?.length ? (
            <Vacio titulo="No se encontraron resultados">
              <p className="text-humo font-medium">{activos.length ? 'Prueba con otro título o quita algún filtro.' : 'Prueba con otro título o con el nombre en inglés o japonés.'}</p>
            </Vacio>
          ) : (
            <>
              <p className="mb-4 text-humo font-medium">{animes.length} {animes.length === 1 ? 'resultado' : 'resultados'}</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-x-5 gap-y-8">
                {animes.map((anime) => <TarjetaAnime key={anime.anilist_id} anime={anime} onAnadir={setElegido} />)}
              </div>
            </>
          )}
      </div>

      <AnadirALista anime={elegido} onCerrar={() => setElegido(null)} />
    </Pagina>
  );
}
