import Boton from './Boton';

// Aviso para cuando no se pueden cargar los datos de AniList: el resto de la página sigue funcionando.
export default function AvisoAnilist({ error, onReintentar }) {
  return (
    <div role="alert" className="grid justify-items-center gap-4 bg-panel border-4 border-linea px-5 py-8 text-center font-texto">
      <p className="font-medium">
        {error?.name === 'AnilistError' ? error.message : 'No se han podido cargar los datos. Inténtalo de nuevo.'}
      </p>
      {onReintentar && <Boton variante="papel" onClick={() => onReintentar()}>Reintentar</Boton>}
    </div>
  );
}
