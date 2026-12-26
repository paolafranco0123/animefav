import { useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { authAPI } from '@/lib/api';
import { getPersonajes } from '@/lib/anilist';
import AvisoAnilist from '@/components/AvisoAnilist';
import Boton from '@/components/Boton';
import { Cargando } from '@/components/Pagina';

const ANIMES_POPULARES = [
  { nombre: 'Naruto', anilist_id: 20 },
  { nombre: 'One Piece', anilist_id: 21 },
  { nombre: 'Dragon Ball Z', anilist_id: 813 },
  { nombre: 'Attack on Titan', anilist_id: 16498 },
  { nombre: 'Demon Slayer', anilist_id: 101922 },
  { nombre: 'Fullmetal Alchemist', anilist_id: 121 },
  { nombre: 'Death Note', anilist_id: 1535 },
  { nombre: 'Sword Art Online', anilist_id: 11757 },
  { nombre: 'My Hero Academia', anilist_id: 21459 },
  { nombre: 'Hunter x Hunter', anilist_id: 11061 },
  { nombre: 'Bleach', anilist_id: 269 },
  { nombre: 'Tokyo Ghoul', anilist_id: 20605 },
  { nombre: 'Blue Lock', anilist_id: 163147 },
  { nombre: 'Cowboy Bebop', anilist_id: 1 },
];

// El contenido de la ventana para cambiar el avatar: un personaje o una foto propia
export default function ElegirAvatar({ onCambiado }) {
  const [subir, setSubir] = useState(false);
  const [anime, setAnime] = useState(ANIMES_POPULARES[0].anilist_id);
  const archivo = useRef(null);

  const { data: personajes, isLoading, error, refetch } = useQuery({
    queryKey: ['avatar-personajes', anime],
    queryFn: () => getPersonajes(anime),
    enabled: !subir,
    staleTime: Infinity,
  });

  const guardar = useMutation({
    mutationFn: async ({ imagen, foto }) => {
      if (imagen) {
        await authAPI.updateAvatar(imagen);
        return imagen;
      }
      const datos = new FormData();
      datos.append('avatar', foto);
      return (await authAPI.uploadAvatar(datos)).data.avatar;
    },
    onSuccess: onCambiado
  });
  const cambiarModo = (valor) => { guardar.reset(); setSubir(valor); };

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <Boton variante={subir ? 'linea' : 'papel'} aria-pressed={!subir} onClick={() => cambiarModo(false)}>Personajes</Boton>
        <Boton variante={subir ? 'papel' : 'linea'} aria-pressed={subir} onClick={() => cambiarModo(true)}>Subir foto</Boton>
      </div>
      {guardar.error && <p role="alert" className="font-medium text-rosa-claro">{guardar.error.response?.data?.error || 'No se ha podido cambiar el avatar. Inténtalo de nuevo.'}</p>}

      {subir ? (
        <div className="grid justify-items-center gap-4 py-10">
          <input
            type="file"
            ref={archivo}
            aria-label="Foto"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const foto = e.target.files[0];
              e.target.value = ''; // para poder volver a elegir la misma
              if (foto) guardar.mutate({ foto });
            }}
          />
          <p className="text-humo font-medium">JPG, PNG o WebP de hasta 10 MB</p>
          <Boton disabled={guardar.isPending} onClick={() => archivo.current.click()}>{guardar.isPending ? 'Subiendo...' : 'Elegir imagen'}</Boton>
        </div>
      ) : (
        <>
          <label className="grid gap-1.5 font-bold">
            Anime
            <select value={anime} onChange={(e) => setAnime(Number(e.target.value))} className="campo w-full cursor-pointer">
              {ANIMES_POPULARES.map(({ anilist_id: id, nombre }) => <option key={id} value={id}>{nombre}</option>)}
            </select>
          </label>
          {isLoading ? <Cargando /> : error ? (
            <>
              <AvisoAnilist error={error} onReintentar={refetch} />
              <p className="text-center text-humo font-medium">Mientras tanto, puedes subir una foto.</p>
            </>
          ) : (
            <ul className="grid grid-cols-3 sm:grid-cols-5 gap-2 max-h-[45vh] overflow-y-auto">
              {personajes?.map(({ id, nombre, imagen }) => (
                <li key={id}>
                  <button type="button" title={nombre} disabled={guardar.isPending} onClick={() => guardar.mutate({ imagen })} className="block w-full aspect-square border-4 border-linea hover:border-rosa focus-visible:border-rosa outline-none disabled:opacity-50 transition-colors">
                    <img src={imagen} alt={nombre} className="w-full h-full object-cover object-top" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}
