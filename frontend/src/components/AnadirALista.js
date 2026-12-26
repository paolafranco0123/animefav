'use client';

import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { listasAPI } from '@/lib/api';
import { colorLista, nombreLista, ordenarListas } from '@/lib/listas';
import Dialogo from './Dialogo';

// Ventana para elegir la lista. Está abierta mientras haya un anime.
export default function AnadirALista({ anime, onCerrar }) {
  const dialogo = useRef(null);
  const cliente = useQueryClient();
  const { data: listas } = useQuery({ queryKey: ['listas'], queryFn: () => listasAPI.getAll().then((r) => r.data), enabled: !!anime });

  useEffect(() => {
    if (anime) dialogo.current.showModal();
  }, [anime]);

  const anadir = useMutation({
    mutationFn: (lista) => listasAPI.addAnime(lista.id_lista, anime),
    onSuccess: (_, lista) => {
      cliente.invalidateQueries({ predicate: ({ queryKey }) => !['fichas', 'emisiones', 'top-anime', 'current-season', 'search', 'search-home'].includes(queryKey[0]) });
      toast.success(`${anime.titulo} está ahora en ${nombreLista(lista.nombre)}`);
      dialogo.current.close();
    },
    onError: (error) => toast.error(error?.response?.data?.error || 'No se pudo añadir el anime')
  });

  return (
    <Dialogo ref={dialogo} titulo="Añadir a una lista" cabecera="Añadir a una lista" onClose={onCerrar}>
      {anime && (
        <>
          <div className="flex items-center gap-4">
            {anime.imagen && <img src={anime.imagen} alt="" className="w-16 h-24 object-cover border-2 border-white shrink-0" />}
            <h2 className="font-titulo text-xl leading-tight break-words min-w-0">{anime.titulo}</h2>
          </div>
          <ul className="grid grid-cols-2 gap-2 max-h-72 overflow-y-auto">
            {listas && ordenarListas(listas).map((lista) => (
              <li key={lista.id_lista} className="min-w-0">
                <button
                  type="button"
                  disabled={anadir.isPending}
                  onClick={() => anadir.mutate(lista)}
                  className="w-full h-full min-h-12 px-3 py-2 bg-panel border-l-4 border-white text-left font-bold break-words hover:bg-white hover:text-tinta disabled:opacity-50 transition-colors"
                  style={colorLista(lista) ? { borderColor: colorLista(lista) } : undefined}
                >
                  {nombreLista(lista.nombre)}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Dialogo>
  );
}
