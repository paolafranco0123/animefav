const contar = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const COLUMNAS = { 3: 'grid-cols-3', 4: 'grid-cols-2 lg:grid-cols-4' };

// Tira de números grandes. Cada cifra: [nombre, valor, detalle]
export function Cifras({ cifras }) {
  return (
    <dl className={`grid ${COLUMNAS[cifras.length]} gap-1 bg-white border-4 border-white`}>
      {cifras.map(([nombre, valor, detalle]) => (
        <div key={nombre} className="flex flex-col-reverse justify-end gap-1 min-w-0 p-3 sm:p-4 lg:p-5 bg-tinta">
          <dt className="max-sm:text-sm font-bold leading-tight break-words">{nombre}{detalle && <span className="block mt-1 text-sm font-medium text-humo">{detalle}</span>}</dt>
          <dd className="font-titulo text-3xl lg:text-4xl leading-tight break-words">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

// Los cuatro números que resumen la actividad
export default function Resumen({ resumen = {} }) {
  const { total_animes: animes = 0, total_episodios: episodios = 0, tiempo_invertido: tiempo, puntuacion_media: media, total_puntuados: puntuados = 0 } = resumen;
  return (
    <Cifras cifras={[
      ['Animes en tus listas', animes],
      ['Episodios vistos', episodios],
      ['Días viendo anime', tiempo?.dias || 0, contar(tiempo?.horas || 0, 'hora', 'horas')],
      ['Nota media', media ? Number(media).toLocaleString('es-ES', { maximumFractionDigits: 1 }) : '—', contar(puntuados, 'puntuado', 'puntuados')],
    ]} />
  );
}
