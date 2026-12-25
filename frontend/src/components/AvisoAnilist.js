// Aviso para cuando no se pueden cargar los datos de AniList: el resto de la página sigue funcionando.
export default function AvisoAnilist({ error, onReintentar }) {
  return (
    <div role="alert" className="bg-gray-900 border border-gray-800 rounded-2xl px-5 py-6 text-center">
      <p className="text-gray-300 text-sm">
        {error?.name === 'AnilistError' ? error.message : 'No se han podido cargar los datos. Inténtalo de nuevo.'}
      </p>
      {onReintentar && (
        <button onClick={() => onReintentar()} className="mt-3 text-sm text-rose-400 hover:text-rose-300 hover:underline">
          Reintentar
        </button>
      )}
    </div>
  );
}
