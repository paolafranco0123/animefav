// Un tramo por episodio; si hay más que tramos, cada uno representa varios.
export default function BarraEpisodios({ titulo, vistos, total, tramos = 26, className = 'h-6' }) {
  if (!total) return null;
  const paso = `calc(100% / ${Math.min(total, tramos)})`;
  return (
    <div
      role="progressbar"
      aria-label={`Progreso de ${titulo}`}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={Math.min(vistos, total)}
      className={`relative overflow-hidden bg-linea -skew-x-5 ${className}`}
    >
      <div className="absolute inset-y-0 left-0 bg-sol transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${Math.min(100, (vistos / total) * 100)}%` }} />
      <div
        className="absolute inset-0"
        style={{ background: `repeating-linear-gradient(90deg, transparent 0, transparent calc(${paso} - 3px), var(--color-tinta) calc(${paso} - 3px), var(--color-tinta) ${paso})` }}
      />
    </div>
  );
}
