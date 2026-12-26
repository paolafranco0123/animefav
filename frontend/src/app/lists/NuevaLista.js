import { useState } from 'react';
import { listasAPI } from '@/lib/api';
import { useAccionLista } from '@/lib/useListas';
import Boton from '@/components/Boton';
import Vineta from '@/components/Vineta';
import ElegirColor from './ElegirColor';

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
    <div className="flex h-36 sm:h-44 lg:h-52">
      <Vineta trama className="flex-1">
        <button type="button" onClick={() => setAbierta(true)} className="group absolute inset-0 w-full grid place-items-center outline-none focus-visible:outline-4 focus-visible:-outline-offset-8 focus-visible:outline-sol">
          <span className="bg-white text-tinta font-black px-5 py-3 group-hover:bg-sol transition-colors">Nueva lista</span>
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
      <ElegirColor color={color} onElegir={setColor} />
      <div className="flex flex-wrap gap-2">
        <Boton type="submit" disabled={!nombre.trim() || crear.isPending}>Crear lista</Boton>
        <Boton variante="linea" onClick={() => setAbierta(false)}>Cancelar</Boton>
      </div>
    </form>
  );
}
