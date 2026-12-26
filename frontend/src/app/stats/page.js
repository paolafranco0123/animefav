'use client';

import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { statsAPI } from '@/lib/api';
import { getFichas } from '@/lib/anilist';
import { nombreLista, ordenarListas } from '@/lib/listas';
import AvisoAnilist from '@/components/AvisoAnilist';
import { BarrasHorizontales, Columnas } from '@/components/Barras';
import MisNotas from '@/components/MisNotas';
import Pagina, { Cabecera, Cargando, Titulo } from '@/components/Pagina';
import Resumen from '@/components/Resumen';

// Los cinco géneros más repetidos entre los animes que ha empezado a ver
async function pedirGeneros(ids) {
  const fichas = await getFichas(ids);
  const totales = {};
  for (const id of ids) {
    for (const genero of fichas[id]?.generos || []) totales[genero] = (totales[genero] || 0) + 1;
  }
  return Object.entries(totales).map(([nombre, total]) => ({ nombre, total })).sort((a, b) => b.total - a.total).slice(0, 5);
}

const MESES = 6;
// Los últimos meses, también los que no tienen nada. «mes» llega como AAAA-MM.
const porMeses = (actividad) => {
  const hoy = new Date();
  return Array.from({ length: MESES }, (_, i) => {
    const fecha = new Date(hoy.getFullYear(), hoy.getMonth() - MESES + 1 + i, 1);
    const clave = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`;
    return {
      clave,
      nombre: fecha.toLocaleDateString('es-ES', { month: 'short' }),
      descripcion: fecha.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }),
      valor: Number(actividad.find((a) => a.mes === clave)?.animes_añadidos) || 0
    };
  });
};

function Grafico({ id, titulo, hayDatos, vacio, children }) {
  return (
    <section aria-labelledby={id} className="min-w-0">
      <Cabecera id={id} titulo={titulo} />
      {hayDatos ? children : <p className="text-humo font-medium">{vacio}</p>}
    </section>
  );
}

export default function StatsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [user, loading, router]);

  const { data: stats, isLoading, error, refetch } = useQuery({
    queryKey: ['stats'],
    queryFn: () => statsAPI.getResumen().then((r) => r.data),
    enabled: !!user
  });
  const vistos = stats?.animes_vistos || [];
  const generos = useQuery({
    queryKey: ['generos-favoritos', vistos],
    queryFn: () => pedirGeneros(vistos),
    enabled: vistos.length > 0
  });

  if (loading || !user) return null;
  if (!stats) return (
    <Pagina>
      <Titulo>Estadísticas</Titulo>
      {isLoading ? <Cargando /> : <AvisoAnilist error={error} onReintentar={refetch} />}
    </Pagina>
  );

  const listas = ordenarListas(stats.animes_por_lista || []).map(({ nombre, total }) => ({ nombre: nombreLista(nombre), valor: Number(total) }));
  const notas = stats.distribucion_puntuaciones || [];
  const meses = porMeses(stats.actividad_mensual || []);
  const totalGeneros = generos.data?.reduce((suma, g) => suma + g.total, 0);

  return (
    <Pagina>
      <Titulo>Estadísticas</Titulo>
      <Resumen resumen={stats.resumen} />

      <div className="grid lg:grid-cols-2 gap-x-16 gap-y-14 my-14">
        <Grafico id="por-lista" titulo="Animes por lista" hayDatos={listas.some((l) => l.valor)} vacio="Todavía no tienes animes en tus listas.">
          <BarrasHorizontales datos={listas} />
        </Grafico>
        <Grafico id="generos" titulo="Géneros favoritos" hayDatos={vistos.length > 0 && (!generos.data || generos.data.length > 0)} vacio="Saldrán aquí cuando veas algún episodio.">
          {generos.error ? <AvisoAnilist error={generos.error} onReintentar={generos.refetch} />
            : !generos.data ? <Cargando />
            : <BarrasHorizontales datos={generos.data.map((g) => ({ nombre: g.nombre, valor: g.total, texto: `${Math.round((g.total / totalGeneros) * 100)}%` }))} />}
        </Grafico>
        <Grafico id="por-nota" titulo="Qué notas pones" hayDatos={notas.length > 0} vacio="Todavía no has puntuado ningún anime.">
          <Columnas datos={Array.from({ length: 10 }, (_, i) => ({ nombre: i + 1, descripcion: `Nota ${i + 1}`, valor: Number(notas.find((n) => Number(n.valor) === i + 1)?.total) || 0 }))} />
        </Grafico>
        <Grafico id="por-mes" titulo="Animes añadidos por mes" hayDatos={meses.some((m) => m.valor)} vacio={`No has añadido animes en los últimos ${MESES} meses.`}>
          <Columnas datos={meses} />
        </Grafico>
      </div>

      <MisNotas />
    </Pagina>
  );
}
