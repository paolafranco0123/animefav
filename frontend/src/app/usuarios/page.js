'use client';

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { perfilesAPI } from '@/lib/api';
import Boton from '@/components/Boton';
import Pagina, { Cargando, Titulo, Vacio } from '@/components/Pagina';
import { FilaUsuario } from '@/components/Usuario';

export default function UsuariosPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [texto, setTexto] = useState('');
  const [busqueda, setBusqueda] = useState('');

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [user, loading, router]);

  const { data: usuarios, isLoading, error } = useQuery({
    queryKey: ['buscar-usuarios', busqueda],
    queryFn: () => perfilesAPI.buscar(busqueda).then((r) => r.data),
    enabled: !!user && busqueda.length > 0
  });

  if (loading || !user) return null;

  return (
    <Pagina ancho="max-w-3xl">
      <Titulo>Buscar usuarios</Titulo>
      <form role="search" onSubmit={(e) => { e.preventDefault(); setBusqueda(texto.trim().replace(/^@/, '').toLowerCase()); }} className="flex gap-3 mb-8">
        <input
          type="search"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          aria-label="Nombre de usuario"
          placeholder="Nombre de usuario..."
          autoCapitalize="none"
          spellCheck={false}
          className="campo flex-1"
        />
        <Boton type="submit">Buscar</Boton>
      </form>

      {isLoading ? <Cargando />
        : error ? <p role="alert" className="bg-panel border-4 border-linea px-5 py-8 text-center font-medium">{error.response?.data?.error || 'No se ha podido buscar. Inténtalo de nuevo.'}</p>
        : usuarios?.length ? <div className="grid sm:grid-cols-2 gap-3">{usuarios.map((usuario) => <FilaUsuario key={usuario.username} usuario={usuario} />)}</div>
        : usuarios ? (
          <Vacio titulo="No hay nadie con ese nombre"><p className="text-humo font-medium">Comprueba que está bien escrito: se busca por nombre de usuario.</p></Vacio>
        ) : (
          <Vacio titulo="Mira qué ven los demás"><p className="text-humo font-medium">Busca a alguien por su nombre de usuario para ver sus listas públicas y seguirle la pista.</p></Vacio>
        )}
    </Pagina>
  );
}
