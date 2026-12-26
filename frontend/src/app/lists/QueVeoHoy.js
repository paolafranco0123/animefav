import { useRef, useState } from 'react';
import Link from 'next/link';
import { Dices, X } from 'lucide-react';
import Boton from '@/components/Boton';
import Vineta from '@/components/Vineta';

// Elige al azar un anime de «Pendiente»
export default function QueVeoHoy({ animes, onEmpezar }) {
  const dialogo = useRef(null);
  const [id, setId] = useState(null);
  const elegido = animes.find((a) => a.id_anime === id);

  const elegir = () => {
    const otros = animes.filter((a) => a.id_anime !== id);
    const candidatos = otros.length ? otros : animes;
    setId(candidatos[Math.floor(Math.random() * candidatos.length)].id_anime);
  };
  const cerrar = () => dialogo.current.close();

  return (
    <>
      <Boton onClick={() => { elegir(); dialogo.current.showModal(); }}><Dices size={20} aria-hidden="true" /> ¿Qué veo hoy?</Boton>
      <dialog
        ref={dialogo}
        aria-labelledby="que-veo-hoy"
        onClick={(e) => e.target === dialogo.current && cerrar()}
        className="m-auto w-[min(24rem,calc(100vw-2.5rem))] bg-tinta text-white border-4 border-white backdrop:bg-black/75"
      >
        {elegido && (
          <div className="flex flex-col gap-4 p-5">
            <div className="flex items-center justify-between">
              <p className="font-bold">Hoy toca</p>
              <button type="button" onClick={cerrar} aria-label="Cerrar" className="grid place-items-center w-11 h-11 -mr-3 text-humo hover:text-white"><X size={20} /></button>
            </div>
            <Vineta key={id} imagen={elegido.imagen_portada} className="golpe h-72" />
            <h2 id="que-veo-hoy" className="font-titulo text-xl leading-tight break-words" aria-live="polite">{elegido.titulo}</h2>
            <div className="flex flex-wrap gap-2">
              <Boton onClick={() => { cerrar(); onEmpezar(elegido); }}>Empezar a verlo</Boton>
              {animes.length > 1 && <Boton variante="papel" onClick={elegir}>Otro</Boton>}
            </div>
            {elegido.anilist_id && <Link href={`/anime/${elegido.anilist_id}`} className="self-start inline-flex items-center min-h-11 font-bold underline underline-offset-4 hover:text-rosa-claro">Ver su ficha</Link>}
          </div>
        )}
      </dialog>
    </>
  );
}
