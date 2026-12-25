'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { adminAPI, foroAPI } from '@/lib/api';
import { Avatar } from '@/components/Usuario';
import TextoPlano from '@/components/TextoPlano';
import { FormularioForo, LIMITES, fechaHora, mensajeDeError, puedeEscribir } from '@/components/Foro';

function Autor({ autor }) {
  const contenido = (
    <>
      <Avatar usuario={autor} className="w-8 h-8 text-xs" />
      <span className="min-w-0">
        <span className="block text-white text-sm font-semibold truncate">{autor.nombre}</span>
        {autor.username && <span className="block text-gray-500 text-xs truncate">@{autor.username}</span>}
      </span>
    </>
  );
  const clase = 'flex items-center gap-2.5 min-w-0';
  return autor.username ? <Link href={`/u/${autor.username}`} className={`${clase} hover:opacity-80`}>{contenido}</Link> : <div className={clase}>{contenido}</div>;
}

function FormularioReporte({ mensajeId, onHecho, onCancelar }) {
  const [motivo, setMotivo] = useState('');
  const reportar = useMutation({
    mutationFn: () => foroAPI.reportar(mensajeId, motivo),
    onSuccess: ({ data }) => {
      toast.success(data.message);
      onHecho();
    },
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); reportar.mutate(); }} className="mt-4 space-y-2">
      <input
        autoFocus
        aria-label="Motivo del reporte"
        placeholder="¿Qué problema tiene este mensaje?"
        value={motivo}
        onChange={(e) => setMotivo(e.target.value)}
        maxLength={LIMITES.motivo.max}
        className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-white placeholder-gray-600 text-sm focus:outline-none focus:border-rose-500/50"
      />
      {reportar.error && <p role="alert" className="text-rose-400 text-sm">{mensajeDeError(reportar.error, 'No se ha podido enviar el reporte')}</p>}
      <div className="flex gap-4">
        <button type="submit" disabled={motivo.trim().length < LIMITES.motivo.min || reportar.isPending} className="text-xs text-rose-400 hover:text-rose-300 disabled:opacity-40">Enviar reporte</button>
        <button type="button" onClick={onCancelar} className="text-xs text-gray-500 hover:text-white">Cancelar</button>
      </div>
    </form>
  );
}

export default function MensajeForo({ mensaje, hilo, user, onCambio }) {
  const [editando, setEditando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [reporte, setReporte] = useState(null); // null, 'escribiendo' o 'enviado'

  const editar = useMutation({
    mutationFn: (datos) => foroAPI.editar(mensaje.id_mensaje, datos),
    onSuccess: () => {
      setEditando(false);
      toast.success('Mensaje actualizado');
      onCambio();
    },
  });
  const eliminar = useMutation({
    mutationFn: () => foroAPI.eliminar(mensaje.id_mensaje),
    onSuccess: () => {
      toast.success('Mensaje eliminado');
      onCambio();
    },
    onError: (error) => toast.error(mensajeDeError(error, 'No se ha podido eliminar')),
  });

  const ocultar = useMutation({
    mutationFn: (oculto) => adminAPI.ocultarMensaje(mensaje.id_mensaje, oculto),
    onSuccess: (_, oculto) => {
      toast.success(oculto ? 'Mensaje oculto' : 'El mensaje vuelve a verse');
      onCambio();
    },
    onError: (error) => toast.error(mensajeDeError(error, 'No se ha podido cambiar el mensaje')),
  });
  const esAdmin = user?.rol === 'admin';

  const accion = 'text-xs text-gray-500 hover:text-white transition-colors disabled:opacity-50';

  if (mensaje.estado !== 'visible') {
    return (
      <article className="bg-gray-900/50 border border-gray-800 rounded-2xl p-5 flex flex-wrap justify-between gap-3">
        <p className="text-gray-500 text-sm italic">{mensaje.estado === 'oculto' ? 'Mensaje ocultado por la moderación' : 'Mensaje eliminado'}</p>
        <time dateTime={mensaje.fecha} className="text-gray-600 text-xs">{fechaHora(mensaje.fecha)}</time>
        {esAdmin && mensaje.estado === 'oculto' && (
          <button type="button" disabled={ocultar.isPending} onClick={() => ocultar.mutate(false)} className={`${accion} w-full text-left`}>Volver a mostrar</button>
        )}
      </article>
    );
  }

  return (
    <article className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        {mensaje.autor && <Autor autor={mensaje.autor} />}
        <p className="text-gray-600 text-xs"><time dateTime={mensaje.fecha}>{fechaHora(mensaje.fecha)}</time>{mensaje.editado && ' · editado'}</p>
      </div>

      {editando ? (
        <FormularioForo
          conTitulo={!mensaje.es_respuesta}
          inicial={{ texto: mensaje.texto, titulo: hilo.titulo }}
          etiqueta="Editar mensaje"
          boton="Guardar"
          enviando={editar.isPending}
          error={editar.error}
          onEnviar={(datos) => editar.mutate(datos)}
          onCancelar={() => { setEditando(false); editar.reset(); }}
        />
      ) : (
        <TextoPlano>{mensaje.texto}</TextoPlano>
      )}

      {mensaje.es_mio && !editando && (
        <div className="flex items-center gap-4 mt-4">
          {confirmando ? (
            <>
              <span className="text-xs text-gray-400">¿Eliminar este mensaje?</span>
              <button type="button" disabled={eliminar.isPending} onClick={() => eliminar.mutate()} className="text-xs text-rose-400 hover:text-rose-300 disabled:opacity-50">Sí, eliminar</button>
              <button type="button" onClick={() => setConfirmando(false)} className={accion}>Cancelar</button>
            </>
          ) : (
            <>
              {!hilo.cerrado && puedeEscribir(user) && <button type="button" onClick={() => setEditando(true)} className={accion}>Editar</button>}
              <button type="button" onClick={() => setConfirmando(true)} className={accion}>Eliminar</button>
            </>
          )}
        </div>
      )}

      {!mensaje.es_mio && (
        <div className="flex items-center gap-4 mt-4">
          {puedeEscribir(user) && reporte === null && <button type="button" onClick={() => setReporte('escribiendo')} className={accion}>Reportar</button>}
          {reporte === 'enviado' && <span className="text-xs text-gray-600">Reportado</span>}
          {esAdmin && <button type="button" disabled={ocultar.isPending} onClick={() => ocultar.mutate(true)} className={accion}>Ocultar</button>}
        </div>
      )}
      {reporte === 'escribiendo' && <FormularioReporte mensajeId={mensaje.id_mensaje} onHecho={() => setReporte('enviado')} onCancelar={() => setReporte(null)} />}
    </article>
  );
}
