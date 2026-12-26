'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { listasAPI } from '@/lib/api';
import { estadoDe, porUltimoVisto } from '@/lib/listas';
import { useDatosAnime } from '@/lib/useDatosAnime';
import { useCambiosEnListas, useOrdenFijo } from '@/lib/useListas';
import AvisoEmision from '@/components/AvisoEmision';
import BarraEpisodios from '@/components/BarraEpisodios';
import { Cabecera } from '@/components/Pagina';

// Los tres últimos animes que ha visto, para seguir sin salir del inicio
export default function SigueViendo({ listas }) {
  const viendo = listas.find((l) => l.nombre === 'Watching');
  const { data } = useQuery({
    queryKey: ['lista-animes', viendo?.id_lista],
    queryFn: () => listasAPI.getAnimes(viendo.id_lista).then((r) => r.data),
    enabled: viendo?.total_animes > 0
  });
  const animes = useOrdenFijo(data, porUltimoVisto, 'visto')?.slice(0, 3);
  const { datosDe } = useDatosAnime(animes);
  const { guardarProgreso } = useCambiosEnListas(listas);
  if (!animes?.length || !viendo.total_animes) return null;

  return (
    <section aria-labelledby="sigue-viendo" className="mt-10">
      <Cabecera id="sigue-viendo" titulo="Sigue viendo" />
      <div className="grid lg:grid-cols-3 gap-5">
        {animes.map((anime) => {
          const { total, meta, aviso } = datosDe(anime);
          return (
            <article key={anime.id_anime} className="relative flex min-w-0 bg-panel border-4 border-white">
              {anime.imagen_portada && <img src={anime.imagen_portada} alt="" className="w-24 h-36 object-cover shrink-0 border-r-4 border-white" />}
              <div className="flex-1 min-w-0 flex flex-col gap-2 p-3">
                <h3 className="font-black leading-tight line-clamp-2">
                  {anime.anilist_id ? <Link href={`/anime/${anime.anilist_id}`} className="enlace-tarjeta">{anime.titulo}</Link> : anime.titulo}
                </h3>
                <p className="text-sm text-humo font-medium">{estadoDe({ ...anime, total, meta })}</p>
                <div className="mt-auto flex items-end gap-3">
                  <div className="flex-1 min-w-0 flex flex-col items-start gap-2">
                    <AvisoEmision aviso={aviso} />
                    <div className="w-full"><BarraEpisodios titulo={anime.titulo} vistos={anime.episodios_vistos} total={meta} tramos={13} className="h-2.5" /></div>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(total) && anime.episodios_vistos >= total}
                    onClick={() => guardarProgreso(viendo, anime, (n) => n + 1, total)}
                    aria-label={`Sumar un episodio a ${anime.titulo}`}
                    className="relative z-10 grid place-items-center w-12 h-12 shrink-0 bg-rosa text-tinta text-lg font-black hover:bg-rosa-claro disabled:bg-linea disabled:text-humo transition-colors"
                  >+1</button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
