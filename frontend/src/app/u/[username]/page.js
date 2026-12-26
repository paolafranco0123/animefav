'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { contarAnimes, nombreLista } from '@/lib/listas';
import toast from 'react-hot-toast';
import { useAuth } from '@/context/AuthContext';
import { perfilesAPI } from '@/lib/api';
import Boton from '@/components/Boton';
import Pagina, { Cabecera, Cargando, Titulo, Vacio } from '@/components/Pagina';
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

  if (loading || isLoading) return <Pagina><Cargando /></Pagina>;

  if (!perfil) return (
    <Pagina>
      <Vacio titulo={error?.response?.status === 404 ? 'Este usuario no existe' : 'No se ha podido cargar el perfil'}>
        <Link href="/usuarios" className="enlace">Buscar usuarios</Link>
      </Vacio>
    </Pagina>
  );

  return (
    <Pagina ancho="max-w-4xl">
      <header className="flex flex-wrap items-center gap-5 lg:gap-8 mb-12">
        <Avatar usuario={perfil} className="w-28 h-28 lg:w-36 lg:h-36 border-4 text-5xl" />
        <div className="flex-1 basis-60 min-w-0">
          <Titulo className="">{perfil.nombre}</Titulo>
          <p className="mt-1 mb-3 font-bold break-words">@{perfil.username}</p>
          {perfil.es_mio ? (
            <Link href="/profile" className="enlace">Editar mi perfil</Link>
          ) : esDemo(user) ? (
            <p className="text-humo font-medium">No puedes seguir a nadie en modo demo</p>
          ) : (
            <Boton variante={perfil.siguiendo ? 'linea' : 'rosa'} disabled={seguirMutation.isPending} onClick={() => (user ? seguirMutation.mutate() : router.push('/login'))}>
              {perfil.siguiendo ? 'Dejar de seguir' : 'Seguir'}
            </Boton>
          )}
        </div>
      </header>

      <div className="grid gap-14">
        <FavoritosPublicos favoritos={perfil.favoritos} />

        <section aria-labelledby="listas">
          <Cabecera id="listas" titulo="Listas públicas" />
          {perfil.listas.length === 0 ? (
            <p className="text-humo font-medium">{perfil.es_mio ? 'No tienes listas públicas. Puedes abrir una desde «Listas».' : 'No tiene listas públicas'}</p>
          ) : (
            <ul className="grid sm:grid-cols-2 gap-3">
              {perfil.listas.map((lista) => (
                <li key={lista.id_lista} className="min-w-0">
                  <Link href={`/u/${perfil.username}/listas/${lista.id_lista}`} className="group block h-full p-4 bg-panel border-4 border-white hover:bg-white hover:text-tinta transition-colors">
                    <span className="block font-titulo text-lg leading-tight break-words">{nombreLista(lista.nombre)}</span>{' '}
                    <span className="block mt-1 font-medium text-humo group-hover:text-tinta">{contarAnimes(lista.total_animes)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Pagina>
  );
}
