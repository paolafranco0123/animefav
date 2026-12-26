import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart } from 'lucide-react';
import toast from 'react-hot-toast';
import { reseniasAPI } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { esDemo } from '@/components/AvisoDemo';
import Boton from '@/components/Boton';
import { Cabecera } from '@/components/Pagina';
import { Avatar } from '@/components/Usuario';

const MINIMO = 10; // letras, como en el backend
const parrafo = 'font-medium leading-relaxed whitespace-pre-line [overflow-wrap:anywhere]';

function Formulario({ inicial, guardando, onGuardar, onCancelar }) {
  const [texto, setTexto] = useState(inicial);
  const enviar = (e) => {
    e.preventDefault();
    if (texto.trim().length < MINIMO) return toast.error(`La reseña debe tener al menos ${MINIMO} caracteres`);
    onGuardar(texto.trim());
  };
  return (
    <form onSubmit={enviar} className="grid gap-3">
      <textarea autoFocus aria-label="Tu reseña" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe tu opinión sobre este anime..." rows={5} className="campo w-full py-3 resize-y" />
      <div className="flex gap-3">
        <Boton type="submit" disabled={guardando}>Guardar</Boton>
        <Boton variante="linea" onClick={onCancelar}>Cancelar</Boton>
      </div>
    </form>
  );
}

export default function Resenias({ anilistId, animeId, asegurarGuardado, conSesion }) {
  const { user, loading } = useAuth();
  const cliente = useQueryClient();
  const [editando, setEditando] = useState(false);
  const clave = ['resenas-anime', anilistId];
  const { data: resenias = [] } = useQuery({
    queryKey: clave,
    queryFn: () => reseniasAPI.getByAnime(animeId).then((r) => r.data?.reviews || []),
    enabled: !loading && !!animeId,
    staleTime: 0
  });
  const esMia = (r) => Boolean(user) && r.id_usuario === (user.id_usuario ?? user.id);
  const mia = resenias.find(esMia);
  const demas = resenias.filter((r) => !esMia(r));

  const guardar = useMutation({
    mutationFn: async (texto) => (mia ? reseniasAPI.update(mia.id_resenia, texto) : reseniasAPI.create(await asegurarGuardado(), texto)),
    onSuccess: async () => {
      toast.success('Reseña guardada');
      await cliente.invalidateQueries({ queryKey: clave });
      setEditando(false);
    },
    onError: () => toast.error('Error al guardar la reseña')
  });
  const gustar = useMutation({
    mutationFn: (id) => reseniasAPI.toggleLike(id),
    onSuccess: ({ data }, id) => cliente.setQueryData(clave, (antes) => antes?.map((r) => (r.id_resenia === id ? { ...r, liked: data.liked, likes: data.total } : r))),
    onError: () => toast.error('No se ha podido guardar tu «me gusta»')
  });

  return (
    <>
      {user && (
        <section aria-labelledby="mi-resenia">
          <Cabecera id="mi-resenia" titulo="Mi reseña" />
          {esDemo(user) ? <p className="text-humo font-medium">No puedes publicar reseñas en modo demo.</p>
            : editando ? <Formulario inicial={mia?.texto || ''} guardando={guardar.isPending} onGuardar={guardar.mutate} onCancelar={() => setEditando(false)} />
            : mia ? (
              <>
                <p className={parrafo}>{mia.texto}</p>
                <button type="button" onClick={() => setEditando(true)} className="enlace mt-1">Editar reseña</button>
              </>
            ) : <Boton variante="linea" onClick={() => setEditando(true)}>Escribe tu reseña</Boton>}
        </section>
      )}

      {demas.length > 0 && (
        <section aria-labelledby="resenias">
          <Cabecera id="resenias" titulo={`Reseñas (${demas.length})`} />
          <ul className="grid gap-4">
            {demas.map((r) => {
              const autor = r.usuario_nombre || 'Usuario';
              return (
                <li key={r.id_resenia} className="bg-panel p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <Avatar usuario={{ nombre: autor, avatar: r.usuario_avatar }} />
                    <p className="flex-1 min-w-0 font-bold break-words">{autor}</p>
                    <button
                      type="button"
                      aria-label={`Me gusta (${r.likes})`}
                      aria-pressed={Boolean(r.liked)}
                      disabled={esDemo(user) || gustar.isPending}
                      title={esDemo(user) ? 'No disponible en modo demo' : undefined}
                      onClick={() => conSesion(() => gustar.mutate(r.id_resenia))}
                      className={`inline-flex items-center gap-2 min-h-11 px-3 shrink-0 font-bold transition-colors disabled:opacity-50 ${r.liked ? 'text-rosa-claro' : 'text-humo hover:text-white'}`}
                    >
                      <Heart size={20} fill={r.liked ? 'currentColor' : 'none'} aria-hidden="true" /> {r.likes}
                    </button>
                  </div>
                  <p className={parrafo}>{r.texto}</p>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
