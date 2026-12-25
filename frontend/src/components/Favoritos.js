'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Heart, Loader2, Search, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { authAPI } from '@/lib/api';
import { buscar, buscarPersonajes } from '@/lib/anilist';
import AvisoAnilist from '@/components/AvisoAnilist';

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
    <div className={`${className} bg-gray-800 rounded-lg overflow-hidden shrink-0 flex items-center justify-center`}>
      {src ? <img src={src} alt="" className="w-full h-full object-cover" /> : <Heart size={18} className="text-gray-600" />}
    </div>
  );
}

function Tarjeta({ tipo, favorito, children }) {
  return (
    <div role="group" aria-label={TIPOS[tipo].titulo} className="flex items-center gap-4 p-4 bg-gray-900 border border-gray-800 rounded-2xl min-w-0">
      <Imagen src={favorito?.imagen} className="w-14 h-20" />
      <div className="min-w-0 flex-1">
        <p className="text-gray-500 text-xs mb-1">{TIPOS[tipo].titulo}</p>
        {!favorito ? (
          <p className="text-gray-600 text-sm">Sin elegir</p>
        ) : tipo === 'anime' ? (
          <Link href={`/anime/${favorito.anilist_id}`} className="block text-white text-sm font-semibold break-words line-clamp-2 hover:text-rose-400 transition-colors">
            {favorito.nombre}
          </Link>
        ) : (
          <p className="text-white text-sm font-semibold break-words line-clamp-2">{favorito.nombre}</p>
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
    <section aria-labelledby="favoritos" className="mb-8">
      <h2 id="favoritos" className="text-white font-bold mb-4">Favoritos</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {elegidos.map((tipo) => <Tarjeta key={tipo} tipo={tipo} favorito={favoritos[tipo]} />)}
      </div>
    </section>
  );
}

function Selector({ tipo, guardando, onElegir, onCerrar }) {
  const [texto, setTexto] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const { data: resultados, isFetching, error, refetch } = useQuery({
    queryKey: ['buscar-favorito', tipo, busqueda],
    queryFn: () => TIPOS[tipo].buscar(busqueda),
    enabled: busqueda.length > 0,
  });

  useEffect(() => {
    const alPulsar = (e) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  }, [onCerrar]);

  return (
    <div className="fixed inset-0 bg-gray-950/80 backdrop-blur-sm flex items-center justify-center z-50 px-4">
      <div role="dialog" aria-modal="true" aria-labelledby="titulo-selector" className="bg-gray-900 border border-gray-800 rounded-2xl p-6 w-full max-w-lg shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 id="titulo-selector" className="text-white font-bold">{TIPOS[tipo].titulo}</h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="text-gray-500 hover:text-white transition-colors"><X size={20} /></button>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); setBusqueda(texto.trim()); }} className="flex gap-2 mb-4">
          <input
            autoFocus
            type="text"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            maxLength={100}
            aria-label={`Buscar ${tipo}`}
            placeholder={`Buscar ${tipo}...`}
            className="flex-1 min-w-0 bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-white placeholder-gray-600 text-sm focus:outline-none focus:border-rose-500/50"
          />
          <button type="submit" aria-label="Buscar" className="bg-rose-600 hover:bg-rose-700 text-white px-4 rounded-xl transition-colors"><Search size={16} /></button>
        </form>

        {isFetching ? (
          <div className="flex justify-center py-12"><Loader2 size={28} className="text-rose-500 animate-spin" /></div>
        ) : error ? (
          <AvisoAnilist error={error} onReintentar={refetch} />
        ) : resultados?.length ? (
          <ul className="space-y-1 max-h-80 overflow-y-auto">
            {resultados.map((resultado) => (
              <li key={resultado.id}>
                <button
                  type="button"
                  disabled={guardando}
                  onClick={() => onElegir(resultado)}
                  className="w-full flex items-center gap-3 p-2 rounded-xl text-left hover:bg-gray-800 transition-colors disabled:opacity-50"
                >
                  <Imagen src={resultado.imagen} className="w-10 h-14" />
                  <span className="min-w-0">
                    <span className="block text-white text-sm line-clamp-2">{resultado.nombre}</span>
                    {resultado.anime && <span className="block text-gray-500 text-xs truncate">{resultado.anime}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-gray-600 text-sm text-center py-12">{resultados ? 'Sin resultados' : 'Escribe un nombre y pulsa Intro'}</p>
        )}
      </div>
    </div>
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
    onError: (e) => toast.error(e.response?.data?.error || 'No se ha podido guardar. Inténtalo de nuevo.'),
  });

  return (
    <section aria-labelledby="mis-favoritos" className="mb-6">
      <h2 id="mis-favoritos" className="text-white font-bold text-sm mb-4">Mis favoritos</h2>
      {error && <p className="text-gray-500 text-sm">No se han podido cargar</p>}
      {favoritos && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Object.keys(TIPOS).map((tipo) => (
            <Tarjeta key={tipo} tipo={tipo} favorito={favoritos[tipo]}>
              <div className="flex gap-4 mt-2 text-xs">
                <button type="button" onClick={() => setEligiendo(tipo)} className="text-rose-400 hover:text-rose-300 transition-colors">
                  {favoritos[tipo] ? 'Cambiar' : 'Elegir'}
                </button>
                {favoritos[tipo] && (
                  <button type="button" disabled={mutation.isPending} onClick={() => mutation.mutate({ tipo })} className="text-gray-500 hover:text-white transition-colors disabled:opacity-50">
                    Quitar
                  </button>
                )}
              </div>
            </Tarjeta>
          ))}
        </div>
      )}
      {eligiendo && (
        <Selector
          tipo={eligiendo}
          guardando={mutation.isPending}
          onElegir={(elegido) => mutation.mutate({ tipo: eligiendo, elegido })}
          onCerrar={() => setEligiendo(null)}
        />
      )}
    </section>
  );
}
