'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Loader2, Lock, MessageSquare, Plus } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { foroAPI } from '@/lib/api';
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
    <div role="alert" className="text-center py-6">
      <p className="text-gray-400 text-sm">{mensajeDeError(error, alternativa)}</p>
      <button type="button" onClick={() => onReintentar()} className="mt-3 text-sm text-rose-400 hover:text-rose-300 hover:underline">Reintentar</button>
    </div>
  );
}

export function Paginacion({ pagina, paginas, onCambiar }) {
  if (paginas <= 1) return null;
  const boton = 'p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 disabled:opacity-30 transition-colors';
  return (
    <nav aria-label="Páginas" className="flex items-center justify-center gap-3 mt-5 text-sm text-gray-500">
      <button type="button" aria-label="Página anterior" disabled={pagina <= 1} onClick={() => onCambiar(pagina - 1)} className={boton}><ChevronLeft size={16} /></button>
      <span>Página {pagina} de {paginas}</span>
      <button type="button" aria-label="Página siguiente" disabled={pagina >= paginas} onClick={() => onCambiar(pagina + 1)} className={boton}><ChevronRight size={16} /></button>
    </nav>
  );
}

// Explica por qué no se puede escribir. Es solo una ayuda: quien lo impide es el backend.
export function SinPermiso({ user }) {
  const caja = 'text-sm text-gray-400 bg-gray-800/50 border border-gray-700/50 rounded-xl px-4 py-3';
  if (!user) return <p className={caja}><Link href="/login" className="text-rose-400 hover:text-rose-300">Inicia sesión</Link> para participar en el foro.</p>;
  if (user.rol === 'demo') return <p className={caja}>Estás en modo demo: puedes leer el foro, pero no participar.</p>;
  return <p className={caja}>No puedes participar en el foro: un administrador te ha bloqueado. Puedes seguir usando el resto de la web.</p>;
}
export const puedeEscribir = (user) => Boolean(user) && user.rol !== 'demo' && !user.bloqueado_foro;

// Para abrir un hilo, responder y editar. Si falla, lo escrito no se pierde.
export function FormularioForo({ conTitulo, inicial = {}, etiqueta, boton, enviando, error, onEnviar, onCancelar }) {
  const [titulo, setTitulo] = useState(inicial.titulo ?? '');
  const [texto, setTexto] = useState(inicial.texto ?? '');
  const campo = 'w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 text-sm focus:outline-none focus:border-rose-500/50';
  const valido = texto.trim().length >= LIMITES.texto.min && (!conTitulo || titulo.trim().length >= LIMITES.titulo.min);
  return (
    <form onSubmit={(e) => { e.preventDefault(); onEnviar({ texto, ...(conTitulo && { titulo }) }, () => setTexto('')); }} className="space-y-3">
      {conTitulo && (
        <input aria-label="Título del hilo" placeholder={`Título (mínimo ${LIMITES.titulo.min} caracteres)`} value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={LIMITES.titulo.max} className={campo} />
      )}
      <textarea aria-label={etiqueta} placeholder="Escribe tu mensaje..." value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={LIMITES.texto.max} rows={4} className={`${campo} resize-y`} />
      {error && <p role="alert" className="text-rose-400 text-sm">{mensajeDeError(error, 'No se ha podido publicar. Inténtalo de nuevo.')}</p>}
      <div className="flex items-center justify-end gap-3">
        <span className="mr-auto text-gray-600 text-xs">{texto.length}/{LIMITES.texto.max}</span>
        {onCancelar && <button type="button" onClick={onCancelar} className="text-gray-400 hover:text-white text-sm px-3 py-2 transition-colors">Cancelar</button>}
        <button type="submit" disabled={!valido || enviando} className="bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-sm font-medium px-5 py-2 rounded-xl transition-colors">
          {enviando ? 'Publicando...' : boton}
        </button>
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
    <section aria-labelledby="foro" className="bg-gray-900 border border-gray-800 rounded-2xl p-6 mb-6">
      <div className="flex items-center justify-between gap-4 mb-4">
        <h2 id="foro" className="text-white font-bold">Foro {data?.total > 0 && <span className="text-gray-500 font-normal text-sm ml-1">({data.total})</span>}</h2>
        {puedeEscribir(user) && !creando && (
          <button type="button" onClick={() => setCreando(true)} className="flex items-center gap-1.5 text-sm text-rose-400 hover:text-rose-300 transition-colors"><Plus size={15} /> Nuevo hilo</button>
        )}
      </div>

      {!puedeEscribir(user) && <div className="mb-4"><SinPermiso user={user} /></div>}
      {creando && (
        <div className="mb-6">
          <FormularioForo conTitulo etiqueta="Mensaje" boton="Crear hilo" enviando={crear.isPending} error={crear.error} onEnviar={(datos) => crear.mutate(datos)} onCancelar={() => { setCreando(false); crear.reset(); }} />
        </div>
      )}

      {animeId === undefined && errorId ? (
        <ErrorForo error={errorId} alternativa="No se han podido cargar los hilos." onReintentar={onReintentarId} />
      ) : isLoading || animeId === undefined ? (
        <div className="flex justify-center py-6"><Loader2 size={24} className="text-rose-500 animate-spin" /></div>
      ) : error ? (
        <ErrorForo error={error} alternativa="No se han podido cargar los hilos." onReintentar={refetch} />
      ) : !data?.total ? (
        <p className="text-gray-600 text-sm">Todavía no hay hilos sobre este anime.</p>
      ) : (
        <>
          <ul className="space-y-2">
            {data.hilos.map((hilo) => (
              <li key={hilo.id_hilo}>
                <Link href={`/anime/${anilistId}/foro/${hilo.id_hilo}`} className="flex items-center gap-3 p-3 bg-gray-800/50 border border-gray-700/50 rounded-xl hover:border-rose-500/40 transition-colors">
                  {hilo.autor ? <Avatar usuario={hilo.autor} className="w-9 h-9 text-sm" /> : <div className="w-9 h-9 rounded-full bg-gray-800 shrink-0" />}
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm font-semibold line-clamp-2 [overflow-wrap:anywhere] ${hilo.titulo ? 'text-white' : 'text-gray-500 italic'}`}>{tituloVisible(hilo)}</span>
                    <span className="block text-gray-500 text-xs mt-0.5">
                      {hilo.autor && `${hilo.autor.nombre} · `}Última actividad: {fechaHora(hilo.ultima_actividad)}
                    </span>
                  </span>
                  {hilo.cerrado && <Lock size={14} aria-label="Hilo cerrado" className="text-gray-500 shrink-0" />}
                  <span aria-label={`${hilo.respuestas} ${hilo.respuestas === 1 ? 'respuesta' : 'respuestas'}`} className="flex items-center gap-1 text-gray-500 text-xs shrink-0"><MessageSquare size={13} /> {hilo.respuestas}</span>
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
