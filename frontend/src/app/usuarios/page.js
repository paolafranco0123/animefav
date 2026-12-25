'use client';

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { Search, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { perfilesAPI } from '@/lib/api';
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
    queryFn: () => perfilesAPI.buscar(busqueda).then(r => r.data),
    enabled: !!user && busqueda.length > 0
  });

  if (loading || !user) return null;

  return (
    <main className="min-h-screen bg-gray-950">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-2xl font-black text-white mb-6">Buscar usuarios</h1>
        <form
          onSubmit={(e) => { e.preventDefault(); setBusqueda(texto.trim().replace(/^@/, '').toLowerCase()); }}
          className="flex gap-3 mb-6"
        >
          <div className="relative flex-1">
            <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              aria-label="Nombre de usuario"
              placeholder="Nombre de usuario..."
              autoCapitalize="none"
              spellCheck={false}
              className="w-full bg-gray-900 border border-gray-800 rounded-xl pl-10 pr-4 py-3 text-white placeholder-gray-600 text-sm focus:outline-none focus:border-rose-500/50 transition-colors"
            />
          </div>
          <button type="submit" className="bg-rose-600 hover:bg-rose-700 text-white font-medium px-6 py-3 rounded-xl text-sm transition-colors">
            Buscar
          </button>
        </form>

        {isLoading ? (
          <div className="flex justify-center py-12"><Loader2 size={28} className="text-rose-500 animate-spin" /></div>
        ) : error ? (
          <p role="alert" className="text-gray-400 text-sm text-center py-12">
            {error.response?.data?.error || 'No se ha podido buscar. Inténtalo de nuevo.'}
          </p>
        ) : usuarios?.length ? (
          <div className="space-y-2">
            {usuarios.map((usuario) => <FilaUsuario key={usuario.username} usuario={usuario} />)}
          </div>
        ) : (
          <p className="text-gray-600 text-sm text-center py-12">
            {usuarios ? 'No hay ningún usuario con ese nombre' : 'Busca a otras personas por su nombre de usuario'}
          </p>
        )}
      </div>
    </main>
  );
}
