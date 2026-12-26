const contar = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

// Los cuatro números que resumen la actividad
export default function Resumen({ resumen = {} }) {
  const { total_animes: animes = 0, total_episodios: episodios = 0, tiempo_invertido: tiempo, puntuacion_media: media, total_puntuados: puntuados = 0 } = resumen;
  const cifras = [
    ['Animes en tus listas', animes],
    ['Episodios vistos', episodios],
    ['Días viendo anime', tiempo?.dias || 0, contar(tiempo?.horas || 0, 'hora', 'horas')],
    ['Nota media', media ? Number(media).toLocaleString('es-ES', { maximumFractionDigits: 1 }) : '—', contar(puntuados, 'puntuado', 'puntuados')],
  ];
  return (
    <dl className="grid grid-cols-2 lg:grid-cols-4 gap-1 bg-white border-4 border-white">
      {cifras.map(([nombre, valor, detalle]) => (
        <div key={nombre} className="flex flex-col-reverse justify-end gap-1 min-w-0 p-4 lg:p-5 bg-tinta">
          <dt className="font-bold leading-tight">{nombre}{detalle && <span className="block mt-1 text-sm font-medium text-humo">{detalle}</span>}</dt>
          <dd className="font-titulo text-3xl lg:text-4xl leading-tight break-words">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}
