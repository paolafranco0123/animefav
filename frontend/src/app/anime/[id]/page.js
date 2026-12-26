'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { animesAPI, listasAPI, puntuacionesAPI, reseniasAPI } from '@/lib/api';
import { nombreLista } from '@/lib/listas';
import { getAnime } from '@/lib/anilist';
import AvisoAnilist from '@/components/AvisoAnilist';
import { SeccionForo } from '@/components/Foro';
import { esDemo } from '@/components/AvisoDemo';
import { useRouter, useParams } from 'next/navigation';
import { Star, Plus, Loader2, ChevronLeft, ExternalLink, Tv, Calendar, Users, Heart } from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';

function StarRating({ value, onChange }) {
  const [hover, setHover] = useState(0);
  return (
    <div className="flex gap-1 items-center flex-wrap">
      {[1,2,3,4,5,6,7,8,9,10].map(star => (
        <button
          key={star}
          aria-label={`Puntuar con ${star}`}
          onClick={() => onChange(star)}
          onMouseEnter={() => setHover(star)}
          onMouseLeave={() => setHover(0)}
          className="transition-transform hover:scale-110"
        >
          <Star
            size={20}
            className={`transition-colors ${
              star <= (hover || value)
                ? 'text-yellow-400 fill-yellow-400'
                : 'text-gray-700'
            }`}
          />
        </button>
      ))}
      {value > 0 && <span className="text-white font-bold ml-2">{value}/10</span>}
    </div>
  );
}

export default function AnimeDetailPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const anilistId = params?.id;
  const queryClient = useQueryClient();

  const [addingTo, setAddingTo] = useState(false);
  const [selectedList, setSelectedList] = useState('');
  const [myRating, setMyRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [editingReview, setEditingReview] = useState(false);

  // La ficha la ve cualquiera; para puntuar, reseñar o guardar en listas hace falta sesión.
  const conSesion = (accion) => (user ? accion() : router.push('/login'));

const { data: anime, isLoading, error, refetch } = useQuery({
    queryKey: ['anime', anilistId],
    queryFn: () => getAnime(anilistId),
    enabled: !!anilistId
  });

  const { data: listas } = useQuery({
    queryKey: ['listas'],
    queryFn: () => listasAPI.getAll().then(r => r.data),
    enabled: !!user
  });

  // Id del anime en nuestra base de datos, o null si nadie lo ha usado todavía
  const { data: localAnimeId, error: errorId, refetch: refetchId } = useQuery({
    queryKey: ['local-anime-id', anilistId],
    queryFn: () => animesAPI.getGuardado(anilistId).then(r => r.data.animeId),
    enabled: !!anime
  });

  // Se guarda al puntuarlo, reseñarlo, añadirlo a una lista o abrir un hilo, no por visitar su ficha
  const asegurarGuardado = async () => {
    if (localAnimeId) return localAnimeId;
    const { data } = await animesAPI.guardar(anime);
    queryClient.setQueryData(['local-anime-id', anilistId], data.animeId);
    return data.animeId;
  };

// Puntuación
const { data: miPuntuacion } = useQuery({
  queryKey: ['puntuacion', anilistId],
  queryFn: async () => {
    const r = await puntuacionesAPI.getMyRating(localAnimeId);
    return r.data;
  },
  enabled: !!user && !!localAnimeId  // solo cuando ya tenemos el id
});

const likeMutation = useMutation({
  mutationFn: (reseniaId) => reseniasAPI.toggleLike(reseniaId),
 onSuccess: (response, reseniaId) => {
  const { liked, total } = response.data;
  queryClient.setQueryData(['resenas-anime', anilistId], (old) => {
    if (!old) return old;
    return old
      .map(r => 
        r.id_resenia === Number(reseniaId)
          ? { ...r, liked, likes: total }
          : r
      )
      .sort((a, b) => b.likes - a.likes);
  });
},
  onError: (error) => {
    console.error('like error:', error);
  }
});
 

  


// like en reseñas
const { data: resenasAnime, refetch: refetchResenasAnime } = useQuery({
  queryKey: ['resenas-anime', anilistId],
  queryFn: async () => {
    const r = await reseniasAPI.getByAnime(localAnimeId);
    return r.data?.reviews || [];
  },
  enabled: !loading && !!localAnimeId,
  staleTime: 0
});  



// Reseña
const { data: miResenia, refetch: refetchResenia } = useQuery({
  queryKey: ['resenia', anilistId],
  queryFn: async () => {
    const r = await reseniasAPI.getByAnime(localAnimeId);
 
   return r.data?.reviews?.find(rev => 
  rev.id_usuario === user?.id_usuario || rev.id_usuario === user?.id
) || null;
  },
  enabled: !!user && !!localAnimeId
});

// Cargar puntuación en el estado cuando llegue
useEffect(() => {
  if (miPuntuacion?.valor) {
    setMyRating(miPuntuacion.valor);
  }
}, [miPuntuacion]);

// Cargar reseña en el estado cuando llegue
useEffect(() => {
  if (miResenia?.texto) {
    setReviewText(miResenia.texto);
  }
}, [miResenia]);

  const addToListMutation = useMutation({
    mutationFn: () => listasAPI.addAnime(selectedList, anime),
    onSuccess: () => {
      toast.success('Anime añadido a la lista');
      setAddingTo(false);
      setSelectedList('');
      queryClient.invalidateQueries(['listas']);
    },
    onError: () => toast.error('No se pudo añadir — quizás ya está en esa lista')
  });

  const rateMutation = useMutation({
  mutationFn: async (valor) => puntuacionesAPI.rate(await asegurarGuardado(), valor),
  onSuccess: () => {
    toast.success('Puntuación guardada');
    queryClient.invalidateQueries(['puntuacion', anilistId]);
    queryClient.invalidateQueries(['my-ratings']);
  },
  onError: () => toast.error('Error al guardar puntuación')
});

  if (loading || isLoading) return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <Loader2 size={32} className="text-rose-500 animate-spin" />
    </div>
  );
if (!anime) return (
  <main className="min-h-screen bg-gray-950 flex flex-col items-center justify-center gap-4 px-4">
    <p className="text-white text-lg font-bold">No se pudo cargar este anime</p>
    <AvisoAnilist error={error} onReintentar={error?.tipo === 'no-encontrado' ? undefined : refetch} />
    <button
      onClick={() => router.back()}
      className="text-rose-400 hover:text-rose-300 text-sm transition-colors"
    >
      ← Volver
    </button>
  </main>
);


  const genres = anime.generos;
  const studios = anime.estudios.join(', ') || 'Desconocido';
  const trailer = anime.trailer;
  const related = anime.relacionados.slice(0, 6);

  const fechaEstreno = anime.fecha_estreno
    ? new Date(anime.fecha_estreno).toLocaleDateString('es-ES', { year: 'numeric', month: 'long', day: 'numeric' })
    : '—';

  return (
    <main className="min-h-screen bg-gray-950 pb-16">

      {/* Hero */}
      <div className="relative h-72 overflow-hidden">
        <img
          src={anime.imagen_grande}
          alt={anime.titulo}
          className="w-full h-full object-cover object-top scale-110 blur-md opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-gray-950 via-gray-950/40 to-gray-950/20" />
        <button
          onClick={() => router.back()}
          className="absolute top-4 left-4 flex items-center gap-2 text-gray-400 hover:text-white transition-colors bg-gray-950/60 px-3 py-1.5 rounded-lg backdrop-blur-sm text-sm"
        >
          <ChevronLeft size={16} /> Volver
        </button>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 -mt-44 relative z-10">

        {/* Cabecera: portada + info */}
        <div className="flex gap-6 mb-8">
          <img
            src={anime.imagen_grande}
            alt={anime.titulo}
            className="w-40 h-56 object-cover rounded-2xl shadow-2xl shrink-0 border border-gray-700"
          />
          <div className="flex-1 pt-24">
            <h1 className="text-3xl font-black text-white mb-1 leading-tight">{anime.titulo}</h1>
            {anime.titulo_ingles && anime.titulo_ingles !== anime.titulo && (
              <p className="text-gray-500 text-sm mb-3">{anime.titulo_ingles}</p>
            )}

            {/* Géneros */}
            <div className="flex flex-wrap gap-2 mb-4">
              {genres.map(g => (
                <span key={g} className="bg-rose-600/15 text-rose-400 text-xs px-2.5 py-1 rounded-lg border border-rose-500/20">{g}</span>
              ))}
            </div>

            {/* Nota de AniList + info rápida */}
            <div className="flex items-center gap-5 text-sm text-gray-400 mb-5 flex-wrap">
              {anime.score && (
                <div className="flex items-center gap-1.5 bg-yellow-400/10 border border-yellow-400/20 px-3 py-1.5 rounded-xl">
                  <Star size={14} className="text-yellow-400 fill-yellow-400" />
                  <span className="text-yellow-400 font-black text-base">{anime.score}</span>
  
                </div>
              )}
              {anime.episodios && (
                <div className="flex items-center gap-1">
                  <Tv size={13} className="text-gray-500" />
                  <span>{anime.episodios} eps</span>
                </div>
              )}
              {anime.fecha_estreno && (
                <div className="flex items-center gap-1">
                  <Calendar size={13} className="text-gray-500" />
                  <span>{fechaEstreno}</span>
                </div>
              )}
              {anime.estado && (
                <span className={`text-xs px-2.5 py-1 rounded-full border ${
                  anime.en_emision
                    ? 'text-green-400 border-green-400/30 bg-green-400/10'
                    : 'text-gray-500 border-gray-700'
                }`}>
                  {anime.estado}
                </span>
              )}
            </div>

            {/* Botones */}
            <div className="flex gap-3 flex-wrap">
              <button
                onClick={() => conSesion(() => setAddingTo(true))}
                className="flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium px-4 py-2 rounded-xl transition-colors"
              >
                <Plus size={16} /> Añadir a lista
              </button>
              
            </div>
          </div>
        </div>

        {/* Sinopsis */}
        {anime.sinopsis && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 mb-6">
            <h2 className="text-white font-bold mb-3">Sinopsis</h2>
            <p className="text-gray-400 text-sm leading-relaxed whitespace-pre-line">{anime.sinopsis}</p>
          </div>
        )}

        {/* Trailer + Info detallada */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mb-6">

          {/* Trailer */}
          {trailer && (
            <div className="md:col-span-3 bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
              <p className="text-white font-bold px-5 py-4 border-b border-gray-800 text-sm">Trailer</p>
              <div className="aspect-video">
                <iframe src={trailer} className="w-full h-full" allowFullScreen allow="autoplay" />
              </div>
            </div>
          )}

          {/* Info detallada */}
          <div className={`${trailer ? 'md:col-span-2' : 'md:col-span-5'} bg-gray-900 border border-gray-800 rounded-2xl p-5`}>
            <p className="text-white font-bold mb-4 text-sm">Información</p>
            <div className="space-y-3">
              {[
                { label: 'Estudio', value: studios },
                { label: 'Tipo', value: anime.tipo || '—' },
                { label: 'Estado', value: anime.estado || '—' },
                { label: 'Contenido adulto', value: anime.adulto ? 'Sí' : 'No' },
                { label: 'Temporada', value: anime.temporada || '—' },
                { label: 'Duración ep.', value: anime.duracion || '—' },
                { label: 'Fuente', value: anime.fuente || '—' },
              ].map(({ label, value }) => (
                <div key={label} className="flex justify-between items-start gap-4">
                  <span className="text-gray-600 text-xs shrink-0">{label}</span>
                  <span className="text-gray-300 text-xs text-right">{value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {!user && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 mb-6 text-sm text-gray-400">
            <Link href="/login" className="text-rose-400 hover:text-rose-300">Inicia sesión</Link> para puntuar este anime, escribir una reseña o añadirlo a tus listas.
          </div>
        )}

        {/* Mi puntuación */}
        {user && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 mb-6">
          <h2 className="text-white font-bold mb-4">Mi puntuación</h2>
          <StarRating
            value={myRating}
            onChange={(val) => { setMyRating(val); rateMutation.mutate(val); }}
          />
          {myRating === 0 && <p className="text-gray-600 text-xs mt-3">Haz clic en una estrella para puntuar este anime</p>}
        </div>}
 {/* Mi reseña */}
{user && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 mb-6">
  <h2 className="text-white font-bold mb-4">Mi reseña</h2>
  {esDemo(user) ? (
    <p className="text-gray-500 text-sm">No puedes publicar reseñas en modo demo.</p>
  ) : !editingReview ? (
    <div>
      {reviewText ? (
        <div>
          <p className="text-gray-400 text-sm leading-relaxed mb-3">{reviewText}</p>
          <button
            onClick={() => setEditingReview(true)}
            className="text-xs text-gray-500 hover:text-rose-400 transition-colors"
          >
            Editar reseña
          </button>
        </div>
      ) : (
        <button
          onClick={() => setEditingReview(true)}
          className="text-sm text-gray-600 hover:text-rose-400 transition-colors border border-dashed border-gray-700 hover:border-rose-500/40 rounded-xl px-4 py-3 w-full text-left"
        >
          + Escribe tu reseña de este anime...
        </button>
      )}
    </div>
  ) : (
    <div>
      <textarea
        value={reviewText}
        onChange={e => setReviewText(e.target.value)}
        placeholder="Escribe tu opinión sobre este anime..."
        rows={4}
        className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 text-sm focus:outline-none focus:border-rose-500/50 resize-none mb-3"
      />
      <div className="flex gap-3">
        <button
          onClick={() => setEditingReview(false)}
          className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-300 font-medium py-2 rounded-xl text-sm transition-colors"
        >
          Cancelar
        </button>
        <button
          onClick={async () => {
  if (reviewText.trim().length < 10) {
    toast.error('La reseña debe tener al menos 10 caracteres');
    return;
  }
  try {
if (miResenia?.id_resenia) {
  await reseniasAPI.update(miResenia.id_resenia, reviewText.trim());
} else {
  await reseniasAPI.create(await asegurarGuardado(), reviewText.trim());
}
    toast.success('Reseña guardada');
    setEditingReview(false);
    refetchResenia();
  } catch {
    toast.error('Error al guardar la reseña');
  }
}}
        
          className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-medium py-2 rounded-xl text-sm transition-colors"
        >
          Guardar
        </button>
      </div>
    </div>
  )}
</div>}

{/* Reseñas de la comunidad */}
{resenasAnime?.filter(r => r.id_usuario !== user?.id_usuario && r.id_usuario !== user?.id).length > 0 && (
  <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 mb-6">
    <h2 className="text-white font-bold mb-4">
      Reseñas de la comunidad 
      <span className="text-gray-500 font-normal text-sm ml-2">
        ({resenasAnime.filter(r => r.id_usuario !== user?.id_usuario && r.id_usuario !== user?.id).length})
      </span>
    </h2>
    <div className="space-y-3">
      {resenasAnime
        .filter(r => r.id_usuario !== user?.id_usuario && r.id_usuario !== user?.id)
        .map(r => (
          <div key={r.id_resenia} className="bg-gray-800/50 border border-gray-700/50 rounded-xl p-4">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full overflow-hidden border border-rose-500/20 shrink-0">
  {r.usuario_avatar ? (
    <img src={r.usuario_avatar} alt={r.usuario_nombre} className="w-full h-full object-cover" />
  ) : (
    <div className="w-full h-full bg-rose-600/20 flex items-center justify-center">
      <span className="text-rose-400 text-xs font-bold">
        {(r.usuario_nombre || 'U')[0].toUpperCase()}
      </span>
    </div> )}
</div>
                <span className="text-white text-xs font-medium">{r.usuario_nombre || 'Usuario'}</span>
              </div>
              <button
               type="button"
               aria-label={`Me gusta (${r.likes})`}
               disabled={esDemo(user)}
               title={esDemo(user) ? 'No disponible en modo demo' : undefined}
               onClick={(e) => {
  e.stopPropagation();
  conSesion(() => likeMutation.mutate(Number(r.id_resenia)));
}}

                className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg transition-all border shrink-0 disabled:opacity-50 disabled:pointer-events-none ${
                  r.liked
                    ? 'text-rose-400 border-rose-500/30 bg-rose-500/10'
                    : 'text-gray-500 border-gray-700 hover:text-rose-400 hover:border-rose-500/30'
                }`}
              >
                <Heart size={11} className={r.liked ? 'fill-rose-400' : ''} />
                <span>{r.likes}</span>
              </button>
            </div>
            <p className="text-gray-400 text-sm leading-relaxed">{r.texto}</p>
          </div>
        ))}
    </div>
  </div>
)}

        <SeccionForo key={anilistId} anilistId={anilistId} animeId={localAnimeId} errorId={errorId} onReintentarId={refetchId} asegurarGuardado={asegurarGuardado} />

        {/* Animes relacionados */}
        {related.length > 0 && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
            <h2 className="text-white font-bold mb-4">Relacionados</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
              {related.map(r => (
                <Link key={r.anilist_id} href={`/anime/${r.anilist_id}`}>
                  <div className="bg-gray-800 rounded-xl p-3 hover:bg-gray-750 border border-gray-700 hover:border-rose-500/30 transition-all">
                    <p className="text-white text-xs font-medium line-clamp-2 leading-tight mb-1">{r.titulo}</p>
                    <p className="text-rose-400 text-xs">{r.relacion}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Modal añadir a lista */}
      {addingTo && (
        <div className="fixed inset-0 bg-gray-950/80 backdrop-blur-sm flex items-center justify-center z-50 px-4">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <h3 className="text-white font-bold mb-1">Añadir a lista</h3>
            <p className="text-gray-500 text-sm mb-5 truncate">"{anime.titulo}"</p>
            <div className="space-y-2 mb-4">
              {listas?.map(lista => (
                <button
                  key={lista.id_lista}
                  onClick={() => setSelectedList(lista.id_lista)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm text-left transition-all border ${
                    selectedList === lista.id_lista
                      ? 'bg-rose-600/20 border-rose-500/50 text-white'
                      : 'bg-gray-800 border-gray-700 text-gray-300 hover:border-gray-600'
                  }`}
                >
                  {nombreLista(lista.nombre)}
                </button>
              ))}
            </div>
            <div className="flex gap-3">
              <button onClick={() => { setAddingTo(false); setSelectedList(''); }} className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-300 font-medium py-2.5 rounded-xl text-sm transition-colors">
                Cancelar
              </button>
              <button onClick={() => addToListMutation.mutate()} disabled={!selectedList} className="flex-1 bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-medium py-2.5 rounded-xl text-sm transition-colors">
                Añadir
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}