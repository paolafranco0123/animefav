'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Heart, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { authAPI } from '@/lib/api';
import { buscar, buscarPersonajes } from '@/lib/anilist';
import AvisoAnilist from '@/components/AvisoAnilist';
import Boton from '@/components/Boton';
import Dialogo from '@/components/Dialogo';
import { Cabecera, Cargando } from '@/components/Pagina';

const TIPOS = {
  anime: {
    titulo: 'Anime favorito',
    buscar: async (texto) =>
      (await buscar(texto)).map((anime) => ({ id: anime.anilist_id, nombre: anime.titulo, imagen: anime.imagen })),
  },
  personaje: { titulo: 'Personaje favorito', buscar: buscarPersonajes },
};

function Imagen({ src, className }) {
  return (
    <div className={`${className} bg-panel overflow-hidden shrink-0 grid place-items-center`}>
      {src ? <img src={src} alt="" className="w-full h-full object-cover" /> : <Heart size={24} aria-hidden="true" className="text-humo" />}
    </div>
  );
}

function Tarjeta({ tipo, favorito, children }) {
  return (
    <div role="group" aria-label={TIPOS[tipo].titulo} className="flex min-w-0 bg-panel border-4 border-white">
      <Imagen src={favorito?.imagen} className="w-28 h-40 border-r-4 border-white" />
      <div className="flex-1 min-w-0 flex flex-col items-start gap-1 p-4">
        <p className="text-sm text-humo font-medium">{TIPOS[tipo].titulo}</p>
        {!favorito ? (
          <p className="font-bold">Sin elegir</p>
        ) : tipo === 'anime' ? (
          <Link href={`/anime/${favorito.anilist_id}`} className="font-titulo text-lg leading-tight break-words line-clamp-3 max-w-full hover:text-rosa-claro">{favorito.nombre}</Link>
        ) : (
          <p className="font-titulo text-lg leading-tight break-words line-clamp-3 max-w-full">{favorito.nombre}</p>
        )}
        {children}
      </div>
    </div>
  );
}

// En el perfil público: solo los que haya elegido.
export function FavoritosPublicos({ favoritos }) {
  const elegidos = Object.keys(TIPOS).filter((tipo) => favoritos?.[tipo]);
  if (elegidos.length === 0) return null;
  return (
    <section aria-labelledby="favoritos">
      <Cabecera id="favoritos" titulo="Favoritos" />
      <div className="grid sm:grid-cols-2 gap-5">
        {elegidos.map((tipo) => <Tarjeta key={tipo} tipo={tipo} favorito={favoritos[tipo]} />)}
      </div>
    </section>
  );
}

function Selector({ tipo, guardando, errorGuardar, onElegir }) {
  const [texto, setTexto] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const { data: resultados, isFetching, error, refetch } = useQuery({
    queryKey: ['buscar-favorito', tipo, busqueda],
    queryFn: () => TIPOS[tipo].buscar(busqueda),
    enabled: busqueda.length > 0,
  });

  return (
    <>
      <form onSubmit={(e) => { e.preventDefault(); setBusqueda(texto.trim()); }} className="flex gap-2">
        <input
          autoFocus
          type="text"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          maxLength={100}
          aria-label={`Buscar ${tipo}`}
          placeholder={`Buscar ${tipo}...`}
          className="campo flex-1"
        />
        <Boton type="submit" aria-label="Buscar"><Search size={20} aria-hidden="true" /></Boton>
      </form>
      {errorGuardar && <p role="alert" className="font-medium text-rosa-claro">{errorGuardar.response?.data?.error || 'No se ha podido guardar. Inténtalo de nuevo.'}</p>}

      {isFetching ? <Cargando />
        : error ? <AvisoAnilist error={error} onReintentar={refetch} />
        : resultados?.length ? (
          <ul className="grid gap-2 max-h-[50vh] overflow-y-auto">
            {resultados.map((resultado) => (
              <li key={resultado.id}>
                <button
                  type="button"
                  disabled={guardando}
                  onClick={() => onElegir(resultado)}
                  className="group w-full flex items-center gap-3 pr-3 bg-panel text-left hover:bg-white hover:text-tinta transition-colors disabled:opacity-50"
                >
                  <Imagen src={resultado.imagen} className="w-14 h-20" />
                  <span className="min-w-0">
                    <span className="block font-bold leading-tight line-clamp-2">{resultado.nombre}</span>
                    {resultado.anime && <span className="block text-sm font-medium text-humo truncate group-hover:text-tinta">{resultado.anime}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-10 text-center text-humo font-medium">{resultados ? 'Sin resultados' : 'Escribe un nombre y pulsa Intro'}</p>
        )}
    </>
  );
}

// En mi perfil: elegir, cambiar y quitar.
export function MisFavoritos() {
  const queryClient = useQueryClient();
  const [eligiendo, setEligiendo] = useState(null);
  const { data: favoritos, error } = useQuery({
    queryKey: ['favoritos'],
    queryFn: () => authAPI.getFavoritos().then((r) => r.data),
    staleTime: 0,
  });

  const mutation = useMutation({
    mutationFn: ({ tipo, elegido }) => (elegido ? authAPI.guardarFavorito(tipo, elegido) : authAPI.quitarFavorito(tipo)),
    onSuccess: ({ data }, { elegido }) => {
      queryClient.setQueryData(['favoritos'], data);
      queryClient.invalidateQueries({ queryKey: ['perfil'] });
      setEligiendo(null);
      toast.success(elegido ? 'Favorito guardado' : 'Favorito quitado');
    },
    // Al elegir, el error se ve dentro de la ventana
    onError: (e, { elegido }) => !elegido && toast.error(e.response?.data?.error || 'No se ha podido quitar. Inténtalo de nuevo.'),
  });

  return (
    <section aria-labelledby="mis-favoritos">
      <Cabecera id="mis-favoritos" titulo="Mis favoritos" />
      {error && <p className="text-humo font-medium">No se han podido cargar</p>}
      {favoritos && (
        <div className="grid md:grid-cols-2 gap-5">
          {Object.keys(TIPOS).map((tipo) => (
            <Tarjeta key={tipo} tipo={tipo} favorito={favoritos[tipo]}>
              <div className="flex gap-5 mt-auto">
                <button type="button" onClick={() => { mutation.reset(); setEligiendo(tipo); }} className="enlace">{favoritos[tipo] ? 'Cambiar' : 'Elegir'}</button>
                {favoritos[tipo] && (
                  <button type="button" disabled={mutation.isPending} onClick={() => mutation.mutate({ tipo })} className="min-h-11 font-bold text-humo hover:text-white disabled:opacity-50">Quitar</button>
                )}
              </div>
            </Tarjeta>
          ))}
        </div>
      )}
      <Dialogo abierto={Boolean(eligiendo)} titulo="Elegir favorito" cabecera={eligiendo ? TIPOS[eligiendo].titulo : ''} ancho="32rem" onClose={() => setEligiendo(null)}>
        {eligiendo && <Selector tipo={eligiendo} guardando={mutation.isPending} errorGuardar={mutation.error} onElegir={(elegido) => mutation.mutate({ tipo: eligiendo, elegido })} />}
      </Dialogo>
    </section>
  );
}
