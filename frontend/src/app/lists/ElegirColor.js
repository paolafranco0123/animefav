import { useId } from 'react';
import { COLORES } from '@/lib/listas';

export default function ElegirColor({ color, onElegir }) {
  const grupo = useId();
  return (
    <fieldset>
      <legend className="font-bold mb-2">Color</legend>
      <div className="grid grid-cols-4 gap-2">
        {Object.entries(COLORES).map(([clave, { nombre, valor }]) => (
          <label key={clave} className="grid h-11 cursor-pointer border-4 border-transparent has-checked:border-white has-focus-visible:outline-3 has-focus-visible:outline-sol" style={{ backgroundColor: valor }}>
            <input type="radio" name={grupo} value={clave} checked={color === clave} onChange={() => onElegir(clave)} aria-label={nombre} className="sr-only" />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
