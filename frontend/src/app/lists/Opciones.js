import { useState } from 'react';
import { nombreLista } from '@/lib/listas';
import Boton from '@/components/Boton';

// Lo que se hace de vez en cuando con un anime de la lista. A diario basta con el +1 de la portada.
export default function Opciones({ anime, lista, otras, cambios, cerrar }) {
  const { total, meta, titulo } = anime;
  const [vistos, setVistos] = useState(String(anime.episodios_vistos));
  const guardar = (e) => {
    e.preventDefault();
    cambios.guardarProgreso(lista, anime, () => parseInt(vistos, 10) || 0, total);
    cerrar();
  };
  return (
    <>
      <h2 className="font-titulo text-xl leading-tight break-words">{titulo}</h2>
      {lista.nombre !== 'Completed' && (
        <form onSubmit={guardar} noValidate className="flex flex-col gap-2">
          <label htmlFor="episodios" className="font-bold">Episodios vistos</label>
          <div className="flex items-center gap-3">
            <input
              id="episodios"
              type="number"
              inputMode="numeric"
              min={0}
              max={total || 9999}
              value={vistos}
              onChange={(e) => setVistos(e.target.value)}
              onFocus={(e) => e.target.select()}
              className="w-24 min-h-11 px-3 bg-panel border-2 border-linea focus:border-white outline-none font-titulo text-lg"
            />
            {meta > 0 && <span className="text-humo">de {meta}</span>}
            <Boton type="submit" className="ml-auto">Guardar</Boton>
          </div>
        </form>
      )}
      <div>
        <h3 className="font-bold mb-2">Mover a</h3>
        <ul className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto">
          {otras.map((destino) => (
            <li key={destino.id_lista} className="min-w-0">
              <button type="button" onClick={() => { cambios.mover(lista, anime, destino, total); cerrar(); }} className="w-full min-h-11 px-3 py-2 bg-panel text-left font-bold break-words hover:bg-white hover:text-tinta transition-colors">
                {nombreLista(destino.nombre)}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <button type="button" onClick={() => { cambios.quitar(lista, anime); cerrar(); }} className="self-start min-h-11 font-bold text-rosa-claro underline underline-offset-4 hover:text-white">Quitar de la lista</button>
    </>
  );
}
