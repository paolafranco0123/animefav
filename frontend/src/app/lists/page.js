'use client';

import { Suspense, useEffect } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { listasAPI } from '@/lib/api';
import { getFichas } from '@/lib/anilist';
import { ordenarListas, porUltimoVisto } from '@/lib/listas';
import { useCambiosEnListas, useOrdenFijo } from '@/lib/useListas';
import Boton from '@/components/Boton';
import ListaAbierta from './ListaAbierta';
import NuevaLista from './NuevaLista';
import PanelLista from './PanelLista';
import Viendo from './Viendo';

const EN_PORTADA = 3; // animes de «Viendo» que se ven sin abrir la lista

function VistaGeneral({ listas }) {
  const { guardarProgreso } = useCambiosEnListas(listas);
  const consultas = useQueries({
    queries: listas.map((lista) => ({
      queryKey: ['lista-animes', lista.id_lista],
      queryFn: () => listasAPI.getAnimes(lista.id_lista).then((r) => r.data),
      enabled: lista.total_animes > 0
    }))
  });
  const animesDe = (lista) => (lista?.total_animes ? consultas[listas.indexOf(lista)].data : []);

  const viendo = listas.find((l) => l.nombre === 'Watching');
  const enMarcha = useOrdenFijo(animesDe(viendo), porUltimoVisto, 'visto')?.slice(0, EN_PORTADA);

  // El total de episodios no está en nuestra base de datos: se pide a AniList
  const ids = (enMarcha || []).map((a) => a.anilist_id).filter(Boolean).sort((a, b) => a - b);
  const { data: fichas } = useQuery({ queryKey: ['fichas', ids], queryFn: () => getFichas(ids), enabled: ids.length > 0 });
  const totalDe = (anime) => fichas?.[anime.anilist_id]?.episodios || anime.num_episodios || 0;

  return (
    <>
      <h1 className="font-titulo text-3xl lg:text-5xl leading-tight mb-6">Mis listas</h1>
      {viendo && (
        <section aria-labelledby="viendo">
          <div className="flex flex-wrap items-center justify-between gap-x-6 mb-4">
            <h2 id="viendo" className="bg-white text-tinta font-black text-lg px-4 py-1.5">Viendo ahora</h2>
            <Link href={`/lists?open=${viendo.id_lista}`} className="inline-flex items-center min-h-11 font-bold underline underline-offset-4 decoration-rosa decoration-2 hover:text-rosa-claro">
              Abrir Viendo ({viendo.total_animes})
            </Link>
          </div>
          {enMarcha
            ? <Viendo animes={enMarcha} totalDe={totalDe} onSumar={(anime) => guardarProgreso(viendo, anime, (n) => n + 1, totalDe(anime))} />
            : <div className="h-96" aria-hidden="true" />}
        </section>
      )}
      <section aria-label="Las demás listas" className="grid grid-cols-2 lg:grid-cols-3 gap-x-5 sm:gap-x-8 gap-y-8 mt-14">
        {listas.filter((l) => l !== viendo).map((lista) => <PanelLista key={lista.id_lista} lista={lista} animes={animesDe(lista)} />)}
        <NuevaLista />
      </section>
    </>
  );
}

function Contenido() {
  const { user, loading } = useAuth();
  const router = useRouter();
  // La lista abierta va en la dirección: así se conserva al volver atrás o recargar.
  const abierta = Number(useSearchParams().get('open')) || null;

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [user, loading, router]);

  const { data, error, refetch } = useQuery({
    queryKey: ['listas'],
    queryFn: () => listasAPI.getAll().then((r) => r.data),
    enabled: !!user
  });

  if (loading || !user) return null;
  if (error && !data) return (
    <div className="py-20 text-center">
      <p className="font-bold mb-4">No se han podido cargar tus listas.</p>
      <Boton variante="papel" onClick={() => refetch()}>Reintentar</Boton>
    </div>
  );
  if (!data) return <div className="flex justify-center py-20"><Loader2 size={32} className="text-rosa animate-spin" /></div>;

  const listas = ordenarListas(data);
  const lista = listas.find((l) => l.id_lista === abierta);
  return lista ? <ListaAbierta key={lista.id_lista} lista={lista} listas={listas} /> : <VistaGeneral listas={listas} />;
}

// useSearchParams solo existe en el navegador: sin Suspense, "next build" falla.
export default function ListsPage() {
  return (
    <main className="min-h-screen bg-tinta text-white font-texto">
      <div className="max-w-6xl mx-auto px-5 lg:px-8 pt-6 pb-16">
        <Suspense>
          <Contenido />
        </Suspense>
      </div>
    </main>
  );
}
