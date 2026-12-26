'use client';

import { useAuth } from '@/context/AuthContext';

// Solo sirve para no ofrecer lo que no se puede usar: quien lo impide es el backend.
export const esDemo = (user) => user?.rol === 'demo';

export default function AvisoDemo() {
  const { user } = useAuth();
  if (!esDemo(user)) return null;
  return (
    <aside aria-label="Modo demo" className="bg-amber-500/10 border-b border-amber-500/30 px-4 py-2.5 text-center text-xs sm:text-sm text-amber-200">
      <strong>Estás en modo demo.</strong> Puedes crear listas, puntuar y elegir favoritos. No puedes cambiar la cuenta, publicar ni seguir a nadie. La cuenta es compartida y se reinicia cada día.
    </aside>
  );
}
