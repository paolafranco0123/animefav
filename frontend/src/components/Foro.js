'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Lock, MessageSquare, Plus } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { foroAPI } from '@/lib/api';
import Boton from '@/components/Boton';
import { Cabecera, Cargando } from '@/components/Pagina';
import { Avatar } from '@/components/Usuario';

// Los mismos límites que comprueba el backend
export const LIMITES = { titulo: { min: 5, max: 120 }, texto: { min: 2, max: 3000 }, motivo: { min: 5, max: 300 } };

export const fechaHora = (fecha) => new Date(fecha).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' });

export const mensajeDeError = (error, alternativa) =>
  error?.response?.data?.error || (error?.response ? alternativa : 'No se ha podido conectar con el servidor. Inténtalo de nuevo.');

export const tituloVisible = (hilo) =>
  hilo.titulo ?? (hilo.estado === 'oculto' ? 'Hilo ocultado por la moderación' : 'Hilo eliminado');

export function ErrorForo({ error, alternativa, onReintentar }) {
  return (
    <div role="alert" className="grid justify-items-center gap-4 bg-panel border-4 border-linea px-5 py-8 text-center">
      <p className="font-medium">{mensajeDeError(error, alternativa)}</p>
      <Boton variante="papel" onClick={() => onReintentar()}>Reintentar</Boton>
    </div>
  );
}

export function Paginacion({ pagina, paginas, onCambiar }) {
  if (paginas <= 1) return null;
  const boton = 'grid place-items-center w-11 h-11 border-2 border-linea hover:border-white disabled:opacity-30 disabled:pointer-events-none transition-colors';
  return (
    <nav aria-label="Páginas" className="flex items-center justify-center gap-4 mt-6 font-bold">
      <button type="button" aria-label="Página anterior" disabled={pagina <= 1} onClick={() => onCambiar(pagina - 1)} className={boton}><ChevronLeft size={20} /></button>
      <span>Página {pagina} de {paginas}</span>
      <button type="button" aria-label="Página siguiente" disabled={pagina >= paginas} onClick={() => onCambiar(pagina + 1)} className={boton}><ChevronRight size={20} /></button>
    </nav>
  );
}

// Explica por qué no se puede escribir. Es solo una ayuda: quien lo impide es el backend.
export function SinPermiso({ user }) {
  const caja = 'bg-panel px-4 py-3 font-medium';
  if (!user) return <p className={caja}><Link href="/login" className="font-bold underline underline-offset-4 decoration-2 decoration-rosa hover:text-rosa-claro">Inicia sesión</Link> para participar en el foro.</p>;
  if (user.rol === 'demo') return <p className={caja}>Estás en modo demo: puedes leer el foro, pero no participar.</p>;
  return <p className={caja}>No puedes participar en el foro: un administrador te ha bloqueado. Puedes seguir usando el resto de la web.</p>;
}
export const puedeEscribir = (user) => Boolean(user) && user.rol !== 'demo' && !user.bloqueado_foro;

// Para abrir un hilo, responder y editar. Si falla, lo escrito no se pierde.
export function FormularioForo({ conTitulo, inicial = {}, etiqueta, boton, enviando, error, onEnviar, onCancelar }) {
  const [titulo, setTitulo] = useState(inicial.titulo ?? '');
  const [texto, setTexto] = useState(inicial.texto ?? '');
  const valido = texto.trim().length >= LIMITES.texto.min && (!conTitulo || titulo.trim().length >= LIMITES.titulo.min);
  return (
    <form onSubmit={(e) => { e.preventDefault(); onEnviar({ texto, ...(conTitulo && { titulo }) }, () => setTexto('')); }} className="grid gap-3">
      {conTitulo && (
        <input aria-label="Título del hilo" placeholder={`Título (mínimo ${LIMITES.titulo.min} caracteres)`} value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={LIMITES.titulo.max} className="campo w-full" />
      )}
      <textarea aria-label={etiqueta} placeholder="Escribe tu mensaje..." value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={LIMITES.texto.max} rows={4} className="campo w-full py-3 resize-y" />
      {error && <p role="alert" className="font-medium text-rosa-claro">{mensajeDeError(error, 'No se ha podido publicar. Inténtalo de nuevo.')}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Boton type="submit" disabled={!valido || enviando}>{enviando ? 'Publicando...' : boton}</Boton>
        {onCancelar && <Boton variante="linea" onClick={onCancelar}>Cancelar</Boton>}
        <span className="ml-auto text-sm text-humo font-medium">{texto.length}/{LIMITES.texto.max}</span>
      </div>
    </form>
  );
}

// Sección «Foro» de la ficha. animeId es null si nadie ha usado aún ese anime
// en la web, y undefined mientras no se sabe.
export function SeccionForo({ anilistId, animeId, errorId, onReintentarId, asegurarGuardado }) {
  const { user } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pagina, setPagina] = useState(1);
  const [creando, setCreando] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['hilos', animeId, pagina],
    queryFn: () => foroAPI.getHilos(animeId, pagina).then((r) => r.data),
    enabled: !!animeId,
    staleTime: 0,
  });

  const crear = useMutation({
    mutationFn: async (datos) => foroAPI.crearHilo(await asegurarGuardado(), datos),
    onSuccess: ({ data: { id_hilo } }) => {
      queryClient.invalidateQueries({ queryKey: ['hilos'] });
      router.push(`/anime/${anilistId}/foro/${id_hilo}`);
    },
  });

  return (
    <section aria-labelledby="foro">
      <Cabecera id="foro" titulo={data?.total > 0 ? `Foro (${data.total})` : 'Foro'}>
        {puedeEscribir(user) && !creando && (
          <Boton variante="linea" onClick={() => setCreando(true)}><Plus size={18} strokeWidth={3} aria-hidden="true" /> Nuevo hilo</Boton>
        )}
      </Cabecera>

      {!puedeEscribir(user) && <div className="mb-4"><SinPermiso user={user} /></div>}
      {creando && (
        <div className="mb-6">
          <FormularioForo conTitulo etiqueta="Mensaje" boton="Crear hilo" enviando={crear.isPending} error={crear.error} onEnviar={(datos) => crear.mutate(datos)} onCancelar={() => { setCreando(false); crear.reset(); }} />
        </div>
      )}

      {animeId === undefined && errorId ? (
        <ErrorForo error={errorId} alternativa="No se han podido cargar los hilos." onReintentar={onReintentarId} />
      ) : isLoading || animeId === undefined ? (
        <Cargando />
      ) : error ? (
        <ErrorForo error={error} alternativa="No se han podido cargar los hilos." onReintentar={refetch} />
      ) : !data?.total ? (
        <p className="text-humo font-medium">Todavía no hay hilos sobre este anime.</p>
      ) : (
        <>
          <ul className="grid gap-2">
            {data.hilos.map((hilo) => (
              <li key={hilo.id_hilo}>
                <Link href={`/anime/${anilistId}/foro/${hilo.id_hilo}`} className="group flex items-start gap-3 p-3 bg-panel hover:bg-white hover:text-tinta transition-colors">
                  {hilo.autor ? <Avatar usuario={hilo.autor} /> : <div className="w-11 h-11 border-2 border-linea shrink-0" />}
                  <span className="min-w-0 flex-1">
                    <span className={`block leading-tight line-clamp-2 [overflow-wrap:anywhere] ${hilo.titulo ? 'font-black' : 'font-medium text-humo group-hover:text-tinta'}`}>{tituloVisible(hilo)}</span>
                    <span className="block mt-1 text-sm font-medium text-humo group-hover:text-tinta">
                      {hilo.autor && <span className="block break-words">{hilo.autor.nombre}</span>}Última actividad: {fechaHora(hilo.ultima_actividad)}
                    </span>
                  </span>
                  {hilo.cerrado && <Lock size={18} aria-label="Hilo cerrado" className="shrink-0 mt-0.5" />}
                  <span aria-label={`${hilo.respuestas} ${hilo.respuestas === 1 ? 'respuesta' : 'respuestas'}`} className="flex items-center gap-1.5 font-bold shrink-0"><MessageSquare size={18} aria-hidden="true" /> {hilo.respuestas}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Paginacion pagina={data.pagina} paginas={data.paginas} onCambiar={setPagina} />
        </>
      )}
    </section>
  );
}
