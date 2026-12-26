'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { listasAPI } from '@/lib/api';
import { nombreLista } from '@/lib/listas';

const mensajeDe = (error, porDefecto) => error?.response?.data?.error || porDefecto;

// Aviso con un botón: para deshacer, o para dar el paso siguiente.
const avisarConAccion = (texto, accion, alPulsar) => toast((aviso) => (
  <span className="flex items-center gap-4 font-texto">
    {texto}
    <button type="button" onClick={() => { toast.dismiss(aviso.id); alPulsar(); }} className="min-h-11 shrink-0 font-black text-rosa-claro underline underline-offset-4 hover:text-white">
      {accion}
    </button>
  </span>
), { duration: 8000 });

// Ordena los animes una vez y mantiene cada uno en su sitio aunque cambie su progreso: si no, al dar
// a +1 saltaría a otra posición y el siguiente clic caería en otro anime. Cambia con la clave.
export function useOrdenFijo(animes, comparar, clave) {
  const [fijo, setFijo] = useState(null);
  if (animes && fijo?.clave !== clave) {
    setFijo({ clave, puestos: new Map([...animes].sort(comparar).map((a, i) => [a.id_anime, i])) });
  }
  const puesto = (a) => fijo?.puestos.get(a.id_anime) ?? -1; // los nuevos, delante
  return animes && [...animes].sort((a, b) => puesto(a) - puesto(b));
}

// Cambios en los animes de las listas. Van de uno en uno (scope) para que lleguen en orden al
// backend aunque se pulse varias veces seguidas.
export function useCambiosEnListas(listas = []) {
  const cliente = useQueryClient();
  const clave = (listaId) => ['lista-animes', listaId];

  const cambio = useMutation({
    mutationKey: ['cambio-en-lista'],
    scope: { id: 'cambio-en-lista' },
    mutationFn: ({ hacer }) => hacer(),
    onSuccess: (_, { alTerminar }) => alTerminar?.(),
    onError: (error, { fallo }) => toast.error(mensajeDe(error, fallo)),
    // Al acabar el último cambio: también dependen de esto las estadísticas, el calendario y el perfil.
    onSettled: () => {
      if (cliente.isMutating({ mutationKey: ['cambio-en-lista'] }) === 1) {
        cliente.invalidateQueries({ predicate: ({ queryKey }) => !['fichas', 'emisiones'].includes(queryKey[0]) });
      }
    }
  });

  // Se ve al momento, sin esperar al backend; si falla, se recupera lo guardado.
  const guardarProgreso = (lista, anime, calcular, total) => {
    const actual = cliente.getQueryData(clave(lista.id_lista))?.find((a) => a.id_anime === anime.id_anime)?.episodios_vistos ?? anime.episodios_vistos;
    const vistos = Math.min(Math.max(calcular(actual), 0), total || 9999);
    if (vistos === actual) return;
    cliente.cancelQueries({ queryKey: clave(lista.id_lista) });
    cliente.setQueryData(clave(lista.id_lista), (animes) => animes?.map((a) => (a.id_anime === anime.id_anime ? { ...a, episodios_vistos: vistos, ultimo_visto: vistos > actual ? new Date().toISOString() : a.ultimo_visto } : a)));
    cambio.mutate({
      hacer: () => listasAPI.updateProgress(lista.id_lista, anime.id_anime, vistos),
      fallo: 'No se pudo guardar el episodio',
      alTerminar: () => {
        const completado = listas.find((l) => l.nombre === 'Completed');
        if (total && vistos === total && completado) {
          avisarConAccion(`Has terminado ${anime.titulo}`, 'Pasar a Completado', () => mover(lista, { ...anime, episodios_vistos: vistos }, completado, total));
        }
      }
    });
  };

  const devolverProgreso = (lista, anime) =>
    lista.nombre !== 'Completed' && listasAPI.updateProgress(lista.id_lista, anime.id_anime, anime.episodios_vistos);

  const mover = (lista, anime, destino, total) => cambio.mutate({
    hacer: () => listasAPI.moverAnime(lista.id_lista, anime.id_anime, destino.id_lista, total || undefined),
    fallo: 'No se pudo mover el anime',
    alTerminar: () => avisarConAccion(`${anime.titulo} está ahora en ${nombreLista(destino.nombre)}`, 'Deshacer', () => cambio.mutate({
      hacer: async () => {
        await listasAPI.moverAnime(destino.id_lista, anime.id_anime, lista.id_lista, anime.episodios_vistos);
        await devolverProgreso(lista, anime);
      },
      fallo: 'No se pudo deshacer'
    }))
  });

  const quitar = (lista, anime) => cambio.mutate({
    hacer: () => listasAPI.removeAnime(lista.id_lista, anime.id_anime),
    fallo: 'No se pudo quitar el anime',
    alTerminar: () => avisarConAccion(`Has quitado ${anime.titulo}`, 'Deshacer', () => cambio.mutate({
      hacer: async () => {
        await listasAPI.devolverAnime(lista.id_lista, anime.id_anime, anime.episodios_vistos);
        await devolverProgreso(lista, anime);
      },
      fallo: 'No se pudo deshacer'
    }))
  });

  return { guardarProgreso, mover, quitar };
}

// Crear, renombrar, borrar y publicar listas
export function useAccionLista(accion, { exito, fallo, alTerminar }) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: accion,
    onSuccess: (_, datos) => {
      cliente.invalidateQueries({ queryKey: ['listas'] });
      toast.success(typeof exito === 'function' ? exito(datos) : exito);
      alTerminar?.();
    },
    onError: (error) => toast.error(mensajeDe(error, fallo))
  });
}
