import { useState } from 'react';
import { listasAPI } from '@/lib/api';
import { COLORES } from '@/lib/listas';
import { useAccionLista } from '@/lib/useListas';
import Boton from '@/components/Boton';
import Vineta from '@/components/Vineta';

export default function NuevaLista() {
  const [abierta, setAbierta] = useState(false);
  const [nombre, setNombre] = useState('');
  const [color, setColor] = useState('blue');
  const crear = useAccionLista(() => listasAPI.create(nombre.trim(), color), {
    exito: 'Lista creada',
    fallo: 'No se pudo crear la lista',
    alTerminar: () => { setAbierta(false); setNombre(''); setColor('blue'); }
  });

  if (!abierta) return (
    <div className="flex h-36 sm:h-44 lg:h-52 px-1.5">
      <Vineta trama className="flex-1">
        <button type="button" onClick={() => setAbierta(true)} className="group absolute inset-0 w-full grid place-items-center outline-none focus-visible:outline-4 focus-visible:-outline-offset-8 focus-visible:outline-sol">
          <span className="skew-x-5 bg-white text-tinta font-black px-5 py-3 group-hover:bg-sol transition-colors">Nueva lista</span>
        </button>
      </Vineta>
    </div>
  );

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (nombre.trim()) crear.mutate(); }} className="max-lg:col-span-2 flex flex-col gap-4 p-5 bg-panel border-4 border-white">
      <label className="flex flex-col gap-2 font-bold">
        Nombre
        <input
          autoFocus
          value={nombre}
          maxLength={100}
          onChange={(e) => setNombre(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && setAbierta(false)}
          placeholder="Nombre de la lista..."
          className="min-h-11 min-w-0 px-3 bg-tinta border-2 border-linea focus:border-white outline-none font-medium placeholder:text-humo"
        />
      </label>
      <fieldset>
        <legend className="font-bold mb-2">Color</legend>
        <div className="grid grid-cols-4 gap-2">
          {Object.entries(COLORES).map(([clave, { nombre: etiqueta, valor }]) => (
            <label key={clave} className="grid h-11 cursor-pointer -skew-x-5 border-4 border-transparent has-checked:border-white has-focus-visible:outline-3 has-focus-visible:outline-sol" style={{ backgroundColor: valor }}>
              <input type="radio" name="color" value={clave} checked={color === clave} onChange={() => setColor(clave)} aria-label={etiqueta} className="sr-only" />
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <Boton type="submit" disabled={!nombre.trim() || crear.isPending}>Crear lista</Boton>
        <Boton variante="linea" onClick={() => setAbierta(false)}>Cancelar</Boton>
      </div>
    </form>
  );
}
