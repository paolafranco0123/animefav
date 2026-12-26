import { X } from 'lucide-react';

// Ventana modal. Se abre con ref.current.showModal() y se cierra con Escape, con la X o pulsando fuera.
export default function Dialogo({ ref, titulo, cabecera, onClose, children }) {
  return (
    <dialog
      ref={ref}
      aria-label={titulo}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      className="m-auto w-[min(24rem,calc(100vw-2.5rem))] bg-tinta text-white border-4 border-white backdrop:bg-black/75"
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-center justify-between">
          <p className="font-bold">{cabecera}</p>
          <button type="button" onClick={() => ref.current.close()} aria-label="Cerrar" className="grid place-items-center w-11 h-11 -mr-3 text-humo hover:text-white"><X size={20} /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
