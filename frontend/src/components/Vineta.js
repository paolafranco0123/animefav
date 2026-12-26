// Panel de manga: marco blanco con la imagen, o con trama de puntos si no la hay. La altura la pone quien lo usa.
export default function Vineta({ imagen, alt = '', color, encuadre = 'center 25%', trama = false, className = '', children }) {
  return (
    <div className={`relative overflow-hidden border-4 border-white ${trama ? 'trama-rosa' : 'bg-panel'} ${className}`} style={color ? { borderColor: color } : undefined}>
      {imagen && (
        <div className="absolute inset-0">
          <img src={imagen} alt={alt} className="w-full h-full object-cover" style={{ objectPosition: encuadre }} />
        </div>
      )}
      {children}
    </div>
  );
}
