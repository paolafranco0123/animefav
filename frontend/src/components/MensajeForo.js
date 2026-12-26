'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { adminAPI, foroAPI } from '@/lib/api';
import Boton from '@/components/Boton';
import { Avatar } from '@/components/Usuario';
import TextoPlano from '@/components/TextoPlano';
import { FormularioForo, LIMITES, fechaHora, mensajeDeError, puedeEscribir } from '@/components/Foro';

function Autor({ autor }) {
  const contenido = (
    <>
      <Avatar usuario={autor} />
      <span className="min-w-0">
        <span className="block font-bold truncate">{autor.nombre}</span>
        {autor.username && <span className="block text-sm font-medium text-humo truncate">@{autor.username}</span>}
      </span>
    </>
  );
  const clase = 'flex items-center gap-3 min-w-0';
  return autor.username ? <Link href={`/u/${autor.username}`} className={`${clase} hover:text-rosa-claro`}>{contenido}</Link> : <div className={clase}>{contenido}</div>;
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
    <form onSubmit={(e) => { e.preventDefault(); reportar.mutate(); }} className="grid gap-3 mt-4">
      <input
        autoFocus
        aria-label="Motivo del reporte"
        placeholder="¿Qué problema tiene este mensaje?"
        value={motivo}
        onChange={(e) => setMotivo(e.target.value)}
        maxLength={LIMITES.motivo.max}
        className="campo w-full bg-tinta"
      />
      {reportar.error && <p role="alert" className="font-medium text-rosa-claro">{mensajeDeError(reportar.error, 'No se ha podido enviar el reporte')}</p>}
      <div className="flex flex-wrap gap-3">
        <Boton type="submit" disabled={motivo.trim().length < LIMITES.motivo.min || reportar.isPending}>Enviar reporte</Boton>
        <Boton variante="linea" onClick={onCancelar}>Cancelar</Boton>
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

  const accion = 'min-h-11 font-bold text-humo hover:text-white transition-colors disabled:opacity-50';

  if (mensaje.estado !== 'visible') {
    return (
      <article className="border-2 border-linea p-4 lg:p-5 flex flex-wrap justify-between gap-x-4 gap-y-1">
        <p className="text-humo font-medium">{mensaje.estado === 'oculto' ? 'Mensaje ocultado por la moderación' : 'Mensaje eliminado'}</p>
        <time dateTime={mensaje.fecha} className="text-sm text-humo font-medium">{fechaHora(mensaje.fecha)}</time>
        {esAdmin && mensaje.estado === 'oculto' && (
          <button type="button" disabled={ocultar.isPending} onClick={() => ocultar.mutate(false)} className={`${accion} w-full text-left`}>Volver a mostrar</button>
        )}
      </article>
    );
  }

  return (
    // El mensaje que abre el hilo lleva el marco blanco
    <article className={`bg-panel p-4 lg:p-5 ${mensaje.es_respuesta ? '' : 'border-4 border-white'}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        {mensaje.autor && <Autor autor={mensaje.autor} />}
        <p className="text-sm text-humo font-medium"><time dateTime={mensaje.fecha}>{fechaHora(mensaje.fecha)}</time>{mensaje.editado && ' (editado)'}</p>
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
        <div className="flex flex-wrap items-center gap-x-5 mt-2">
          {confirmando ? (
            <>
              <span className="w-full font-medium">¿Eliminar este mensaje?</span>
              <button type="button" disabled={eliminar.isPending} onClick={() => eliminar.mutate()} className="min-h-11 font-bold text-rosa-claro hover:text-white disabled:opacity-50">Sí, eliminar</button>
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
        <div className="flex flex-wrap items-center gap-x-5 mt-2">
          {puedeEscribir(user) && reporte === null && <button type="button" onClick={() => setReporte('escribiendo')} className={accion}>Reportar</button>}
          {reporte === 'enviado' && <span className="text-humo font-medium">Reportado</span>}
          {esAdmin && <button type="button" disabled={ocultar.isPending} onClick={() => ocultar.mutate(true)} className={accion}>Ocultar</button>}
        </div>
      )}
      {reporte === 'escribiendo' && <FormularioReporte mensajeId={mensaje.id_mensaje} onHecho={() => setReporte('enviado')} onCancelar={() => setReporte(null)} />}
    </article>
  );
}
