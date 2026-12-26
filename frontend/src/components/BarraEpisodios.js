// Un tramo por episodio. Si no caben todos, cada tramo representa varios, siempre enteros: el primero
// se enciende con el primer episodio y el último, solo al terminar.
export default function BarraEpisodios({ titulo, vistos, total, tramos = 26, className = 'h-6' }) {
  if (!total) return null;
  const n = Math.min(total, tramos);
  const llenos = vistos >= total ? n : Math.min(n - 1, vistos > 0 ? Math.max(1, Math.round((vistos / total) * n)) : 0);
  return (
    <div
      role="progressbar"
      aria-label={`Progreso de ${titulo}`}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={Math.min(vistos, total)}
      className={`flex gap-[3px] ${className}`}
    >
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className={`flex-1 transition-colors duration-200 motion-reduce:transition-none ${i < llenos ? 'bg-sol' : 'bg-linea'}`} />
      ))}
    </div>
  );
}
