// Etiqueta sobre la portada: cuántos episodios hay sin ver o cuándo sale el siguiente
export default function AvisoEmision({ aviso }) {
  if (!aviso) return null;
  return (
    <p className={`absolute top-0 left-0 px-2.5 py-1 text-sm font-black ${aviso.pendiente ? 'bg-white text-tinta' : 'bg-tinta text-white'}`}>{aviso.texto}</p>
  );
}
