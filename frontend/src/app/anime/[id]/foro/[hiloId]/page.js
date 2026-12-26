'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@/context/AuthContext';
import { adminAPI, foroAPI } from '@/lib/api';
import { ErrorForo, FormularioForo, Paginacion, SinPermiso, mensajeDeError, puedeEscribir, tituloVisible } from '@/components/Foro';
import MensajeForo from '@/components/MensajeForo';
import Pagina, { Cargando, Titulo, Vacio, Volver } from '@/components/Pagina';

function Hilo() {
  const { id: anilistId, hiloId } = useParams();
  const { user, loading } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const pagina = Math.max(1, parseInt(useSearchParams().get('pagina'), 10) || 1);
  const irAPagina = (n) => router.push(`/anime/${anilistId}/foro/${hiloId}?pagina=${n}`);

  const { data: hilo, isLoading, error, refetch } = useQuery({
    queryKey: ['hilo', hiloId, pagina, user?.id_usuario],
    queryFn: () => foroAPI.getHilo(hiloId, pagina).then((r) => r.data),
    enabled: !loading,
    staleTime: 0,
  });
  const actualizar = () => queryClient.invalidateQueries({ queryKey: ['hilo', hiloId] });

  const responder = useMutation({
    mutationFn: ({ texto }) => foroAPI.responder(hiloId, texto),
    onSuccess: ({ data }) => {
      actualizar();
      if (data.pagina !== pagina) irAPagina(data.pagina);
    },
  });

  const cerrar = useMutation({
    mutationFn: (cerrado) => adminAPI.cerrarHilo(hiloId, cerrado),
    onSuccess: (_, cerrado) => {
      toast.success(cerrado ? 'Hilo cerrado' : 'Hilo reabierto');
      actualizar();
    },
    onError: (e) => toast.error(mensajeDeError(e, 'No se ha podido cambiar el hilo')),
  });

  if (loading || isLoading) return <Cargando />;
  // Si falla al refrescar, se sigue viendo lo que ya estaba cargado.
  if (!hilo) {
    return [400, 404].includes(error?.response?.status) ? (
      <Vacio titulo="Este hilo no existe">
        <Link href={`/anime/${encodeURIComponent(anilistId)}`} className="enlace">Volver al anime</Link>
      </Vacio>
    ) : (
      <ErrorForo error={error} alternativa="No se ha podido cargar el hilo." onReintentar={refetch} />
    );
  }

  return (
    <>
      <Volver href={`/anime/${hilo.anime.anilist_id ?? encodeURIComponent(anilistId)}`}>{hilo.anime.titulo}</Volver>
      <Titulo className={`mt-1 mb-6 lg:text-4xl! [overflow-wrap:anywhere] ${hilo.titulo ? '' : 'text-humo'}`}>{tituloVisible(hilo)}</Titulo>
      {user?.rol === 'admin' && (
        <button type="button" disabled={cerrar.isPending} onClick={() => cerrar.mutate(!hilo.cerrado)} className="enlace -mt-4 mb-4 disabled:opacity-50">
          {hilo.cerrado ? 'Reabrir hilo' : 'Cerrar hilo'}
        </button>
      )}

      <div className="grid gap-4">
        {hilo.mensajes.map((mensaje) => <MensajeForo key={mensaje.id_mensaje} mensaje={mensaje} hilo={hilo} user={user} onCambio={actualizar} />)}
        {hilo.mensajes.length === 0 && <p className="text-humo font-medium text-center py-12">No hay mensajes en esta página</p>}
      </div>
      <Paginacion pagina={hilo.pagina} paginas={hilo.paginas} onCambiar={irAPagina} />

      <div className="mt-8">
        {hilo.cerrado ? (
          <p className="flex items-center gap-3 bg-panel px-4 py-3 font-medium"><Lock size={18} className="shrink-0" aria-hidden="true" /> Este hilo está cerrado y no admite más respuestas.</p>
        ) : puedeEscribir(user) ? (
          <FormularioForo etiqueta="Tu respuesta" boton="Responder" enviando={responder.isPending} error={responder.error} onEnviar={(datos, vaciar) => responder.mutate(datos, { onSuccess: vaciar })} />
        ) : (
          <SinPermiso user={user} />
        )}
      </div>
    </>
  );
}

// useSearchParams solo existe en el navegador: sin Suspense, "next build" falla.
export default function HiloPage() {
  return (
    <Pagina ancho="max-w-3xl">
      <Suspense><Hilo /></Suspense>
    </Pagina>
  );
}
