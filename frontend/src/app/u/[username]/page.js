'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { nombreLista } from '@/lib/listas';
import { BookmarkPlus, Loader2, UserCheck, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@/context/AuthContext';
import { perfilesAPI } from '@/lib/api';
import { Avatar } from '@/components/Usuario';
import { FavoritosPublicos } from '@/components/Favoritos';
import { esDemo } from '@/components/AvisoDemo';

export default function PerfilPublicoPage() {
  const { username } = useParams();
  const { user, loading } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  // Con otra sesión, el mismo perfil responde distinto (si lo sigo o si es el mío).
  const clave = ['perfil', username, user?.id_usuario];

  const { data: perfil, isLoading, error, refetch } = useQuery({
    queryKey: clave,
    queryFn: () => perfilesAPI.get(username).then(r => r.data),
    enabled: !loading
  });

  const seguirMutation = useMutation({
    mutationFn: () => (perfil.siguiendo ? perfilesAPI.dejarDeSeguir(perfil.username) : perfilesAPI.seguir(perfil.username)),
    onSuccess: ({ data }) => {
      queryClient.setQueryData(clave, (anterior) => ({ ...anterior, siguiendo: data.siguiendo }));
      queryClient.invalidateQueries({ queryKey: ['siguiendo'] });
    },
    onError: (e) => {
      toast.error(e.response?.data?.error || 'No se ha podido completar. Inténtalo de nuevo.');
      refetch(); // quizá ha cambiado en otra pestaña
    }
  });

  if (loading || isLoading) return (
    <main className="min-h-screen bg-gray-950 flex items-center justify-center">
      <Loader2 size={32} className="text-rose-500 animate-spin" />
    </main>
  );

  if (!perfil) return (
    <main className="min-h-screen bg-gray-950 flex flex-col items-center justify-center gap-4 px-4">
      <p className="text-white text-lg font-bold">
        {error?.response?.status === 404 ? 'Este usuario no existe' : 'No se ha podido cargar el perfil'}
      </p>
      <Link href="/usuarios" className="text-rose-400 hover:text-rose-300 text-sm">Buscar usuarios</Link>
    </main>
  );

  return (
    <main className="min-h-screen bg-gray-950">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center gap-5 flex-wrap bg-gray-900 border border-gray-800 rounded-2xl p-6 mb-8">
          <Avatar usuario={perfil} className="w-16 h-16 text-2xl" />
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-black text-white break-words">{perfil.nombre}</h1>
            <p className="text-gray-500 text-sm">@{perfil.username}</p>
          </div>
          {perfil.es_mio ? (
            <Link href="/profile" className="text-sm text-gray-400 hover:text-white border border-gray-700 px-4 py-2 rounded-xl transition-colors">
              Editar mi perfil
            </Link>
          ) : esDemo(user) ? (
            <p className="text-gray-500 text-sm">No puedes seguir a nadie en modo demo</p>
          ) : (
            <button
              onClick={() => (user ? seguirMutation.mutate() : router.push('/login'))}
              disabled={seguirMutation.isPending}
              className={`flex items-center gap-2 text-sm font-medium px-4 py-2 rounded-xl border transition-colors disabled:opacity-50 ${
                perfil.siguiendo
                  ? 'bg-gray-800 border-gray-700 text-gray-300 hover:text-rose-400'
                  : 'bg-rose-600 border-rose-600 hover:bg-rose-700 text-white'
              }`}
            >
              {perfil.siguiendo ? <UserCheck size={16} /> : <UserPlus size={16} />}
              {perfil.siguiendo ? 'Dejar de seguir' : 'Seguir'}
            </button>
          )}
        </div>

        <FavoritosPublicos favoritos={perfil.favoritos} />

        <h2 className="text-white font-bold mb-4">Listas públicas</h2>
        {perfil.listas.length === 0 ? (
          <p className="text-gray-600 text-sm text-center py-12">
            {perfil.es_mio ? 'No tienes listas públicas. Puedes abrir una desde «Listas».' : 'No tiene listas públicas'}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {perfil.listas.map((lista) => (
              <Link
                key={lista.id_lista}
                href={`/u/${perfil.username}/listas/${lista.id_lista}`}
                className="flex items-center gap-3 p-4 bg-gray-900 border border-gray-800 rounded-2xl hover:border-rose-500/40 transition-colors"
              >
                <BookmarkPlus size={20} className="text-rose-400 shrink-0" />
                <span className="min-w-0">
                  <span className="block text-white text-sm font-semibold truncate">{nombreLista(lista.nombre)}</span>
                  <span className="block text-gray-500 text-xs">{lista.total_animes} {lista.total_animes === 1 ? 'anime' : 'animes'}</span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
