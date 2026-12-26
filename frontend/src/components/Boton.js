const VARIANTES = {
  rosa: 'bg-rosa text-tinta hover:bg-rosa-claro',
  papel: 'bg-white text-tinta hover:bg-sol aria-pressed:hover:bg-white',
  linea: 'border-2 border-linea text-white hover:border-white',
};

export default function Boton({ variante = 'rosa', className = '', ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 min-h-11 px-5 font-black transition-colors disabled:opacity-50 disabled:pointer-events-none ${VARIANTES[variante]} ${className}`}
      {...props}
    />
  );
}
