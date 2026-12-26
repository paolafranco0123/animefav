import { useState } from 'react';
import Link from 'next/link';
import { Pencil, Trash2 } from 'lucide-react';
import { listasAPI } from '@/lib/api';
import { COLORES, colorLista, nombreLista } from '@/lib/listas';
import { useAccionLista } from '@/lib/useListas';
import Boton from '@/components/Boton';
import Vineta from '@/components/Vineta';
import ElegirColor from './ElegirColor';
import Privacidad from './Privacidad';

const icono = 'relative z-10 grid place-items-center w-11 h-11 text-humo hover:text-white hover:bg-white/10';

// Una lista en la vista general: tres portadas, el nombre y cuántos animes tiene
export default function PanelLista({ lista, animes }) {
  const [modo, setModo] = useState(null); // null, 'editar' o 'borrar'
  const [nombre, setNombre] = useState('');
  const [colorNuevo, setColorNuevo] = useState(null);
  const cerrar = () => setModo(null);
  const editar = useAccionLista(() => listasAPI.update(lista.id_lista, nombre.trim(), colorNuevo), { exito: 'Lista actualizada', fallo: 'No se pudo cambiar la lista', alTerminar: cerrar });
  const abrirEdicion = () => { setNombre(lista.nombre); setColorNuevo(COLORES[lista.color] ? lista.color : 'gray'); setModo('editar'); };
  const borrar = useAccionLista(() => listasAPI.delete(lista.id_lista), { exito: 'Lista eliminada', fallo: 'No se pudo eliminar la lista' });

  const color = colorLista(lista);
  const portadas = (animes || []).filter((a) => a.imagen_portada).slice(0, 3);
  const vacia = !lista.total_animes;

  return (
    <article className={`relative min-w-0 ${modo ? 'max-lg:col-span-2' : ''}`}>
      <div className="flex gap-1.5 sm:gap-2 h-36 sm:h-44 lg:h-52">
        {portadas.length ? portadas.map((anime, i) => (
          <Vineta key={anime.id_anime} imagen={anime.imagen_portada} color={color} className={['flex-[1.5]', 'flex-1', 'flex-1 max-sm:hidden'][i]} />
        )) : (
          <Vineta color={color} className="flex-1">
            {vacia && <p className="absolute inset-0 grid place-items-center text-humo font-bold">Todavía vacía</p>}
          </Vineta>
        )}
      </div>

      {modo === 'editar' ? (
        <form onSubmit={(e) => { e.preventDefault(); if (nombre.trim()) editar.mutate(); }} className="relative z-10 flex flex-col gap-3 mt-3">
          <input
            autoFocus
            value={nombre}
            maxLength={100}
            onChange={(e) => setNombre(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && cerrar()}
            aria-label="Nuevo nombre de la lista"
            className="min-w-0 min-h-11 px-3 bg-panel border-2 border-linea focus:border-white outline-none"
          />
          <ElegirColor color={colorNuevo} onElegir={setColorNuevo} />
          <div className="flex flex-wrap gap-2">
            <Boton type="submit" disabled={!nombre.trim() || editar.isPending}>Guardar</Boton>
            <Boton variante="linea" onClick={cerrar}>Cancelar</Boton>
          </div>
        </form>
      ) : (
        <div className="flex items-baseline justify-between gap-3 mt-3">
          <h3 className="font-titulo text-base sm:text-xl leading-tight min-w-0 break-words">
            <Link href={`/lists?open=${lista.id_lista}`} className="outline-none hover:text-rosa-claro after:absolute after:inset-0 focus-visible:after:outline-3 focus-visible:after:outline-sol focus-visible:after:outline-offset-4">
              {nombreLista(lista.nombre)}
            </Link>
          </h3>
          <span className="font-titulo text-base sm:text-xl text-rosa-claro" style={color ? { color } : undefined}>{lista.total_animes || 0}</span>
        </div>
      )}

      {modo === 'editar' ? null : modo === 'borrar' ? (
        <div className="relative z-10 flex flex-wrap items-center gap-2 mt-2">
          <p className="w-full text-humo">¿Eliminar la lista? No se puede deshacer.</p>
          <Boton onClick={() => borrar.mutate()} disabled={borrar.isPending}>Eliminar</Boton>
          <Boton variante="linea" onClick={cerrar}>Cancelar</Boton>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between min-h-11 text-humo text-sm font-medium">
          <Privacidad publica={lista.publica} />
          {lista.tipo === 'personalizada' && modo === null && (
            <div className="flex -mr-3">
              <button type="button" onClick={abrirEdicion} aria-label={`Editar la lista ${lista.nombre}`} className={icono}><Pencil size={18} /></button>
              <button type="button" onClick={() => setModo('borrar')} aria-label={`Eliminar la lista ${lista.nombre}`} className={icono}><Trash2 size={18} /></button>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
