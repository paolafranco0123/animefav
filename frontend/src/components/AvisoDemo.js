'use client';

import { useAuth } from '@/context/AuthContext';

// Solo sirve para no ofrecer lo que no se puede usar: quien lo impide es el backend.
export const esDemo = (user) => user?.rol === 'demo';

export default function AvisoDemo() {
  const { user } = useAuth();
  if (!esDemo(user)) return null;
  return (
    <aside aria-label="Modo demo" className="bg-panel text-white font-texto border-b-4 border-rosa px-5 py-3 text-center text-sm font-medium">
      <strong>Estás en modo demo.</strong> Puedes crear listas, puntuar y elegir favoritos. No puedes cambiar la cuenta, publicar ni seguir a nadie. Es compartida y se reinicia cada día.
    </aside>
  );
}
