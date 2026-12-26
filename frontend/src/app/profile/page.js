'use client';

import { useEffect, useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Pencil } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@/context/AuthContext';
import { statsAPI, authAPI } from '@/lib/api';
import { esDemo } from '@/components/AvisoDemo';
import Boton from '@/components/Boton';
import Dialogo from '@/components/Dialogo';
import { MisFavoritos } from '@/components/Favoritos';
import MisNotas from '@/components/MisNotas';
import Pagina, { Cabecera, Titulo } from '@/components/Pagina';
import Resumen from '@/components/Resumen';
import { Avatar, FilaUsuario } from '@/components/Usuario';
import ElegirAvatar from './ElegirAvatar';

function EditarNombre({ user, onGuardado, onCancelar }) {
  const [nombre, setNombre] = useState(user.nombre);
  const [username, setUsername] = useState(user.username || '');
  const guardar = useMutation({
    // Sin nombre de usuario se guarda solo el nombre
    mutationFn: () => authAPI.updateProfile({ nombre, username: username || undefined }),
    onSuccess: ({ data }) => {
      toast.success('Perfil actualizado');
      onGuardado({ nombre: data.user.nombre, username: data.user.username });
    }
  });
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); guardar.mutate(); }}
      onKeyDown={(e) => { if (e.key === 'Escape') onCancelar(); }}
      className="grid gap-3 max-w-md"
    >
      <label className="grid gap-1.5 font-bold">Nombre<input autoFocus value={nombre} onChange={(e) => setNombre(e.target.value)} className="campo w-full" /></label>
      <label className="grid gap-1.5 font-bold">Nombre de usuario<input value={username} onChange={(e) => setUsername(e.target.value)} maxLength={20} autoCapitalize="none" spellCheck={false} className="campo w-full" /></label>
      {guardar.error && <p role="alert" className="font-medium text-rosa-claro">{guardar.error.response?.data?.error || 'No se ha podido guardar. Inténtalo de nuevo.'}</p>}
      <div className="flex gap-3">
        <Boton type="submit" disabled={guardar.isPending}>Guardar</Boton>
        <Boton variante="linea" onClick={onCancelar}>Cancelar</Boton>
      </div>
    </form>
  );
}

// A quién sigo o quién me sigue. Solo lo ve el propio usuario.
function Seguimiento({ clave, titulo, vacio, pedir }) {
  const { data: usuarios, error } = useQuery({ queryKey: [clave], queryFn: () => pedir().then((r) => r.data), staleTime: 0 });
  return (
    <section aria-labelledby={clave} className="min-w-0">
      <Cabecera id={clave} titulo={usuarios ? `${titulo} (${usuarios.length})` : titulo} />
      {error ? <p className="text-humo font-medium">No se ha podido cargar</p>
        : usuarios?.length === 0 ? <p className="text-humo font-medium">{vacio}</p>
        : <div className="grid gap-2 max-h-80 overflow-y-auto">{usuarios?.map((usuario) => <FilaUsuario key={usuario.username} usuario={usuario} />)}</div>}
    </section>
  );
}

export default function ProfilePage() {
  const { user, setUser, loading, logout } = useAuth();
  const router = useRouter();
  const [cambiandoAvatar, setCambiandoAvatar] = useState(false);
  const [editando, setEditando] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [user, loading, router]);

  const { data: stats } = useQuery({
    queryKey: ['stats'],
    queryFn: () => statsAPI.getResumen().then((r) => r.data),
    enabled: !!user
  });

  if (loading || !user) return null;
  const demo = esDemo(user);

  return (
    <Pagina>
      <header className="flex flex-wrap items-start gap-5 lg:gap-8 mb-10">
        <div className="relative shrink-0">
          <Avatar usuario={user} alt="Avatar" className="w-28 h-28 lg:w-36 lg:h-36 border-4 text-5xl" />
          {!demo && (
            <button type="button" onClick={() => setCambiandoAvatar(true)} title="Cambiar avatar" aria-label="Cambiar avatar" className="absolute -right-3 -bottom-3 grid place-items-center w-11 h-11 bg-rosa text-tinta border-4 border-white hover:bg-rosa-claro transition-colors">
              <Pencil size={18} strokeWidth={2.5} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="flex-1 basis-60 min-w-0">
          {editando ? (
            <EditarNombre user={user} onCancelar={() => setEditando(false)} onGuardado={(datos) => { setUser({ ...user, ...datos }); setEditando(false); }} />
          ) : (
            <>
              <div className="flex items-center gap-2">
                <Titulo className="min-w-0">{user.nombre}</Titulo>
                {!demo && <button type="button" onClick={() => setEditando(true)} title="Editar perfil" aria-label="Editar perfil" className="grid place-items-center w-11 h-11 shrink-0 text-humo hover:text-white"><Pencil size={20} aria-hidden="true" /></button>}
              </div>
              {user.username
                ? <p className="mt-1 font-bold break-words">@{user.username}</p>
                : <p className="mt-1 font-bold text-rosa-claro">Elige un nombre de usuario para tener perfil público</p>}
              <p className="text-humo font-medium break-all">{user.email}</p>
              <div className="flex flex-wrap items-center gap-x-6 mt-1">
                {demo ? <p className="text-humo font-medium">Sin perfil público en modo demo</p>
                  : user.username && <Link href={`/u/${user.username}`} className="enlace">Ver mi perfil público</Link>}
                <button type="button" onClick={logout} className="min-h-11 font-bold text-humo hover:text-white">Cerrar sesión</button>
              </div>
            </>
          )}
        </div>
      </header>

      <div className="grid gap-14">
        {stats && <Resumen resumen={stats.resumen} />}
        <MisFavoritos />
        <div className="grid md:grid-cols-2 gap-x-5 gap-y-14">
          <Seguimiento clave="siguiendo" titulo="Siguiendo" vacio="Aún no sigues a nadie" pedir={authAPI.getSiguiendo} />
          <Seguimiento clave="seguidores" titulo="Seguidores" vacio="Aún no te sigue nadie" pedir={authAPI.getSeguidores} />
        </div>
        <MisNotas />
      </div>

      <Dialogo abierto={cambiandoAvatar} titulo="Elige tu avatar" cabecera="Elige tu avatar" ancho="36rem" onClose={() => setCambiandoAvatar(false)}>
        {cambiandoAvatar && <ElegirAvatar onCambiado={(avatar) => { setUser({ ...user, avatar }); setCambiandoAvatar(false); toast.success('Avatar actualizado'); }} />}
      </Dialogo>
    </Pagina>
  );
}
