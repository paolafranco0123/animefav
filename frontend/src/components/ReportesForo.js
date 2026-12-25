'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { adminAPI } from '@/lib/api';
import TextoPlano from '@/components/TextoPlano';
import { ErrorForo, Paginacion, fechaHora, mensajeDeError } from '@/components/Foro';

const ESTADOS = { eliminado: 'Eliminado por su autor', oculto: 'Oculto' };

// Pestaña «Reportes» del panel de administración.
export default function ReportesForo() {
  const queryClient = useQueryClient();
  const [pagina, setPagina] = useState(1);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin-reportes', pagina],
    queryFn: () => adminAPI.getReportes(pagina).then((r) => r.data),
    staleTime: 0,
  });

  const accion = useMutation({
    mutationFn: ({ ejecutar }) => ejecutar(),
    onSuccess: (_, { aviso }) => toast.success(aviso),
    onError: (e) => toast.error(mensajeDeError(e, 'No se ha podido completar')),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-reportes'] });
      queryClient.invalidateQueries({ queryKey: ['admin-usuarios'] });
    },
  });

  if (isLoading) return <div className="flex justify-center py-12"><Loader2 size={28} className="text-rose-500 animate-spin" /></div>;
  if (!data) return <ErrorForo error={error} alternativa="No se han podido cargar los reportes." onReintentar={refetch} />;
  // Al resolver el último de una página se queda vacía.
  if (data.mensajes.length === 0 && pagina > 1) {
    return <div className="text-center py-12"><button type="button" onClick={() => setPagina(1)} className="text-rose-400 text-sm">Ver los reportes que quedan</button></div>;
  }
  if (data.mensajes.length === 0) return <p className="text-center py-12 text-gray-600">No hay reportes pendientes</p>;

  const boton = 'text-xs font-medium px-3 py-2 rounded-lg border transition-colors disabled:opacity-50';
  const secundario = `${boton} bg-gray-800 border-gray-700 text-gray-300 hover:text-white`;
  return (
    <>
      <p className="text-gray-500 text-xs mb-3">Un reporte sigue pendiente hasta que ocultas el mensaje o lo descartas. Cerrar el hilo o bloquear al usuario no lo resuelve.</p>
      <div className="space-y-4">
        {data.mensajes.map(({ id_mensaje, texto, estado, fecha, hilo, anime, autor, reportes }) => {
          const hacer = (ejecutar, aviso) => () => accion.mutate({ ejecutar, aviso });
          return (
            <article key={id_mensaje} className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
              <p className="text-xs text-gray-500 mb-3 [overflow-wrap:anywhere]">
                <span className="text-rose-400 font-medium">{autor ? `${autor.nombre}${autor.username ? ` (@${autor.username})` : ''}` : 'Cuenta eliminada'}</span>
                {' en '}
                {anime.anilist_id
                  ? <Link href={`/anime/${anime.anilist_id}/foro/${hilo.id_hilo}`} className="text-white hover:text-rose-400">{hilo.titulo}</Link>
                  : <span className="text-white">{hilo.titulo}</span>}
                {` · ${anime.titulo} · ${fechaHora(fecha)}`}
                {ESTADOS[estado] && ` · ${ESTADOS[estado]}`}
                {hilo.cerrado && ' · Hilo cerrado'}
                {autor?.bloqueado && ' · Usuario bloqueado'}
              </p>
              <TextoPlano>{texto}</TextoPlano>

              <h3 className="text-gray-400 text-xs font-bold mt-4 mb-1">Reportes ({reportes.length})</h3>
              <ul className="space-y-1">
                {reportes.map((reporte, i) => (
                  <li key={i} className="text-gray-400 text-xs [overflow-wrap:anywhere]">«{reporte.motivo}» — {reporte.username ? `@${reporte.username}` : reporte.nombre}</li>
                ))}
              </ul>

              <div className="flex flex-wrap gap-2 mt-4">
                <button type="button" disabled={accion.isPending} onClick={hacer(() => adminAPI.ocultarMensaje(id_mensaje, true), estado === 'visible' ? 'Mensaje oculto' : 'Reporte atendido')} className={`${boton} bg-rose-600 border-rose-500 text-white hover:bg-rose-700`}>
                  {estado === 'visible' ? 'Ocultar mensaje' : 'Marcar como atendido'}
                </button>
                <button type="button" disabled={accion.isPending} onClick={hacer(() => adminAPI.descartarReportes(id_mensaje), 'Reporte descartado')} className={secundario}>Descartar</button>
                <button type="button" disabled={accion.isPending} onClick={hacer(() => adminAPI.cerrarHilo(hilo.id_hilo, !hilo.cerrado), hilo.cerrado ? 'Hilo reabierto' : 'Hilo cerrado')} className={secundario}>
                  {hilo.cerrado ? 'Reabrir hilo' : 'Cerrar hilo'}
                </button>
                {autor && autor.rol !== 'admin' && (
                  <button type="button" disabled={accion.isPending} onClick={hacer(() => adminAPI.bloquearEnForo(autor.id_usuario, !autor.bloqueado), autor.bloqueado ? 'Usuario desbloqueado' : 'Usuario bloqueado del foro')} className={secundario}>
                    {autor.bloqueado ? 'Desbloquear usuario' : 'Bloquear usuario'}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
      <Paginacion pagina={data.pagina} paginas={data.paginas} onCambiar={setPagina} />
    </>
  );
}
