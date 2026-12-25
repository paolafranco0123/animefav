'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Loader2, Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@/context/AuthContext';
import { adminAPI, foroAPI } from '@/lib/api';
import { ErrorForo, FormularioForo, Paginacion, SinPermiso, mensajeDeError, puedeEscribir, tituloVisible } from '@/components/Foro';
import MensajeForo from '@/components/MensajeForo';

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

  if (loading || isLoading) return <div className="flex justify-center py-24"><Loader2 size={32} className="text-rose-500 animate-spin" /></div>;
  // Si falla al refrescar, se sigue viendo lo que ya estaba cargado.
  if (!hilo) {
    return [400, 404].includes(error?.response?.status) ? (
      <div className="text-center py-24">
        <p className="text-white text-lg font-bold mb-3">Este hilo no existe</p>
        <Link href={`/anime/${encodeURIComponent(anilistId)}`} className="text-rose-400 hover:text-rose-300 text-sm">Volver al anime</Link>
      </div>
    ) : (
      <div className="py-24"><ErrorForo error={error} alternativa="No se ha podido cargar el hilo." onReintentar={refetch} /></div>
    );
  }

  return (
    <>
      <Link href={`/anime/${hilo.anime.anilist_id ?? encodeURIComponent(anilistId)}`} className="inline-flex items-center gap-1 text-gray-500 hover:text-white text-sm mb-4 transition-colors">
        <ChevronLeft size={16} className="shrink-0" /> {hilo.anime.titulo}
      </Link>
      <h1 className={`text-2xl font-black mb-6 [overflow-wrap:anywhere] ${hilo.titulo ? 'text-white' : 'text-gray-500 italic'}`}>{tituloVisible(hilo)}</h1>
      {user?.rol === 'admin' && (
        <button type="button" disabled={cerrar.isPending} onClick={() => cerrar.mutate(!hilo.cerrado)} className="-mt-3 mb-6 block text-xs text-gray-500 hover:text-white transition-colors disabled:opacity-50">
          {hilo.cerrado ? 'Reabrir hilo' : 'Cerrar hilo'}
        </button>
      )}

      <div className="space-y-4">
        {hilo.mensajes.map((mensaje) => <MensajeForo key={mensaje.id_mensaje} mensaje={mensaje} hilo={hilo} user={user} onCambio={actualizar} />)}
        {hilo.mensajes.length === 0 && <p className="text-gray-600 text-sm text-center py-12">No hay mensajes en esta página</p>}
      </div>
      <Paginacion pagina={hilo.pagina} paginas={hilo.paginas} onCambiar={irAPagina} />

      <div className="mt-8">
        {hilo.cerrado ? (
          <p className="flex items-center gap-2 text-sm text-gray-400 bg-gray-800/50 border border-gray-700/50 rounded-xl px-4 py-3"><Lock size={14} className="shrink-0" /> Este hilo está cerrado y no admite más respuestas.</p>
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
    <main className="min-h-screen bg-gray-950">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Suspense><Hilo /></Suspense>
      </div>
    </main>
  );
}
