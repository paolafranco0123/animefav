'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { adminAPI } from '@/lib/api';
import Boton from '@/components/Boton';
import { Cargando, Vacio } from '@/components/Pagina';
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

  if (isLoading) return <Cargando />;
  if (!data) return <ErrorForo error={error} alternativa="No se han podido cargar los reportes." onReintentar={refetch} />;
  // Al resolver el último de una página se queda vacía.
  if (data.mensajes.length === 0 && pagina > 1) {
    return <Boton variante="linea" onClick={() => setPagina(1)}>Ver los reportes que quedan</Boton>;
  }
  if (data.mensajes.length === 0) return <Vacio titulo="No hay reportes pendientes" />;

  return (
    <>
      <p className="max-w-[70ch] mb-5 text-humo font-medium">Un reporte sigue pendiente hasta que ocultas el mensaje o lo descartas. Cerrar el hilo o bloquear al usuario no lo resuelve.</p>
      <div className="grid gap-4">
        {data.mensajes.map(({ id_mensaje, texto, estado, fecha, hilo, anime, autor, reportes }) => {
          const avisos = [ESTADOS[estado], hilo.cerrado && 'Hilo cerrado', autor?.bloqueado && 'Usuario bloqueado'].filter(Boolean);
          const hacer = (ejecutar, aviso) => () => accion.mutate({ ejecutar, aviso });
          return (
            <article key={id_mensaje} className="p-4 lg:p-5 bg-panel">
              <p className="mb-3 text-humo font-medium [overflow-wrap:anywhere]">
                <span className="font-bold text-white">{autor ? `${autor.nombre}${autor.username ? ` (@${autor.username})` : ''}` : 'Cuenta eliminada'}</span>
                {' en '}
                {anime.anilist_id
                  ? <Link href={`/anime/${anime.anilist_id}/foro/${hilo.id_hilo}`} className="font-bold text-white underline underline-offset-4 decoration-2 decoration-rosa hover:text-rosa-claro">{hilo.titulo}</Link>
                  : <span className="font-bold text-white">{hilo.titulo}</span>}
                <span className="block text-sm">{anime.titulo}, {fechaHora(fecha)}</span>
              </p>
              {avisos.length > 0 && (
                <ul className="flex flex-wrap gap-2 mb-3">{avisos.map((aviso) => <li key={aviso} className="px-2.5 py-1 bg-white text-tinta text-sm font-black">{aviso}</li>)}</ul>
              )}
              <TextoPlano>{texto}</TextoPlano>

              <h3 className="mt-5 mb-1 font-bold">Reportes ({reportes.length})</h3>
              <ul className="grid gap-1">
                {reportes.map((reporte, i) => (
                  <li key={i} className="text-humo font-medium [overflow-wrap:anywhere]">«{reporte.motivo}» — {reporte.username ? `@${reporte.username}` : reporte.nombre}</li>
                ))}
              </ul>

              <div className="flex flex-wrap gap-2 mt-5">
                <Boton disabled={accion.isPending} onClick={hacer(() => adminAPI.ocultarMensaje(id_mensaje, true), estado === 'visible' ? 'Mensaje oculto' : 'Reporte atendido')}>
                  {estado === 'visible' ? 'Ocultar mensaje' : 'Marcar como atendido'}
                </Boton>
                <Boton variante="linea" disabled={accion.isPending} onClick={hacer(() => adminAPI.descartarReportes(id_mensaje), 'Reporte descartado')}>Descartar</Boton>
                <Boton variante="linea" disabled={accion.isPending} onClick={hacer(() => adminAPI.cerrarHilo(hilo.id_hilo, !hilo.cerrado), hilo.cerrado ? 'Hilo reabierto' : 'Hilo cerrado')}>
                  {hilo.cerrado ? 'Reabrir hilo' : 'Cerrar hilo'}
                </Boton>
                {autor && autor.rol !== 'admin' && (
                  <Boton variante="linea" disabled={accion.isPending} onClick={hacer(() => adminAPI.bloquearEnForo(autor.id_usuario, !autor.bloqueado), autor.bloqueado ? 'Usuario desbloqueado' : 'Usuario bloqueado del foro')}>
                    {autor.bloqueado ? 'Desbloquear usuario' : 'Bloquear usuario'}
                  </Boton>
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
