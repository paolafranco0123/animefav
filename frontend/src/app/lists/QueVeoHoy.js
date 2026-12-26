import { useRef, useState } from 'react';
import Link from 'next/link';
import { Dices } from 'lucide-react';
import Boton from '@/components/Boton';
import Dialogo from '@/components/Dialogo';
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

  return (
    <>
      <Boton onClick={() => { elegir(); dialogo.current.showModal(); }}><Dices size={20} aria-hidden="true" /> ¿Qué veo hoy?</Boton>
      <Dialogo ref={dialogo} titulo="¿Qué veo hoy?" cabecera="Hoy toca">
        {elegido && (
          <>
            <Vineta key={id} imagen={elegido.imagen_portada} className="golpe h-72" />
            <h2 className="font-titulo text-xl leading-tight break-words" aria-live="polite">{elegido.titulo}</h2>
            <div className="flex flex-wrap gap-2">
              <Boton onClick={() => { dialogo.current.close(); onEmpezar(elegido); }}>Empezar a verlo</Boton>
              {animes.length > 1 && <Boton variante="papel" onClick={elegir}>Otro</Boton>}
            </div>
            {elegido.anilist_id && <Link href={`/anime/${elegido.anilist_id}`} className="self-start inline-flex items-center min-h-11 font-bold underline underline-offset-4 hover:text-rosa-claro">Ver su ficha</Link>}
          </>
        )}
      </Dialogo>
    </>
  );
}
