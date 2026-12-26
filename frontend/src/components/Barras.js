// Gráficos de una sola serie. Cada barra lleva escrito su valor: no hacen falta ejes ni leyenda.

// En horizontal, para comparar cosas con nombre
export function BarrasHorizontales({ datos }) {
  const mayor = Math.max(...datos.map((d) => d.valor), 1);
  return (
    <ul className="grid gap-4">
      {datos.map(({ nombre, valor, texto = valor }) => (
        <li key={nombre}>
          <p className="flex justify-between gap-4 mb-1.5 font-bold leading-tight">
            <span className="min-w-0 break-words">{nombre}</span><span className="shrink-0">{texto}</span>
          </p>
          <div aria-hidden="true" className="h-4 bg-linea"><div className="h-full bg-rosa" style={{ width: `${(valor / mayor) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

// En vertical, para valores que van en orden: notas, meses o días
export function Columnas({ datos }) {
  const mayor = Math.max(...datos.map((d) => d.valor), 1);
  return (
    <ul className="flex gap-1.5 sm:gap-2">
      {datos.map(({ clave, nombre, descripcion = nombre, valor }) => (
        <li key={clave ?? nombre} className="flex-1 min-w-0 text-center">
          <span className="sr-only">{descripcion}: {valor}</span>
          <div aria-hidden="true">
            <div className="flex flex-col justify-end h-44 border-b-4 border-white">
              {valor > 0 && <span className="mb-1 text-sm font-bold">{valor}</span>}
              <div className="bg-rosa" style={{ height: `${(valor / mayor) * 82}%` }} />
            </div>
            <span className="block mt-1.5 text-sm font-medium text-humo">{nombre}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
