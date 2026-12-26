'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

// Ventana modal. Se cierra con Escape, con la X o pulsando fuera. Se abre con «abierto» o con ref.current.showModal().
// Los avisos (toast) quedan detrás de ella: los errores hay que enseñarlos dentro.
export default function Dialogo({ ref, abierto, titulo, cabecera, ancho = '24rem', onClose, children }) {
  const propio = useRef(null);
  const dialogo = ref ?? propio;

  useEffect(() => {
    if (abierto === undefined) return;
    if (abierto && !dialogo.current.open) dialogo.current.showModal();
    if (!abierto && dialogo.current.open) dialogo.current.close();
  }, [abierto, dialogo]);

  return (
    <dialog
      ref={dialogo}
      aria-label={titulo}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      style={{ width: `min(${ancho}, calc(100vw - 2.5rem))` }}
      className="m-auto bg-tinta text-white font-texto border-4 border-white backdrop:bg-black/75"
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-center justify-between">
          <p className="font-bold">{cabecera}</p>
          <button type="button" onClick={() => dialogo.current.close()} aria-label="Cerrar" className="grid place-items-center w-11 h-11 -mr-3 text-humo hover:text-white"><X size={20} /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
