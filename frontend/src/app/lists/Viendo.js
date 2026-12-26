import Link from 'next/link';
import AvisoEmision from '@/components/AvisoEmision';
import Vineta from '@/components/Vineta';
import BarraEpisodios from '@/components/BarraEpisodios';
import Boton from '@/components/Boton';

const TAMANOS = {
  grande: { panel: 'h-96 lg:h-[34rem]', numero: 'text-7xl lg:text-9xl', golpe: 'px-6 py-3 lg:px-8', titulo: 'text-xl lg:text-2xl', pie: '', barra: 'h-7', tramos: 26 },
  normal: { panel: 'h-44 lg:h-52', numero: 'text-3xl lg:text-5xl', golpe: 'px-3 py-2 lg:px-5', titulo: 'text-base lg:text-xl', pie: 'max-lg:flex-col', barra: 'h-5', tramos: 13 },
};

function EnMarcha({ anime, datos: { total, emitidos, aviso, meta }, tamano, onSumar }) {
  const t = TAMANOS[tamano];
  const vistos = anime.episodios_vistos;
  return (
    <article className="relative flex flex-col gap-3 min-w-0">
      <Vineta imagen={anime.imagen_portada} className={t.panel}>
        <div className="absolute top-0 left-0"><AvisoEmision aviso={aviso} /></div>
        <div className={`absolute right-0 bottom-0 bg-rosa text-tinta border-t-4 border-l-4 border-white ${t.golpe}`}>
          <div>
            <p key={vistos} className={`golpe font-titulo leading-none ${t.numero}`}>{vistos}</p>
            <p className="font-black text-sm lg:text-base">{total ? `de ${total} episodios` : emitidos ? `de ${emitidos} emitidos` : 'episodios vistos'}</p>
          </div>
        </div>
      </Vineta>
      <BarraEpisodios titulo={anime.titulo} vistos={vistos} total={meta} tramos={t.tramos} className={t.barra} />
      <div className={`flex items-start justify-between gap-3 grow ${t.pie}`}>
        <h3 className={`font-titulo leading-tight line-clamp-3 min-w-0 pt-1.5 ${t.titulo}`}>
          {anime.anilist_id ? (
            <Link href={`/anime/${anime.anilist_id}`} className="outline-none hover:text-rosa-claro after:absolute after:inset-0 focus-visible:after:outline-3 focus-visible:after:outline-sol focus-visible:after:outline-offset-4">
              {anime.titulo}
            </Link>
          ) : anime.titulo}
        </h3>
        <Boton variante="papel" onClick={onSumar} disabled={Boolean(total) && vistos >= total} aria-label={`Sumar un episodio a ${anime.titulo}`} className="relative z-10 shrink-0">+1</Boton>
      </div>
    </article>
  );
}

// Los primeros animes de «Viendo»: uno en grande y hasta dos al lado
export default function Viendo({ animes, datosDe, onSumar }) {
  const [primero, ...otros] = animes;
  if (!primero) return (
    <Vineta trama className="h-72">
      <div className="absolute inset-0 grid place-items-center p-6">
        <div className="bg-white text-tinta p-6 max-w-sm text-center">
          <h3 className="font-titulo text-xl leading-tight">No estás viendo nada</h3>
          <p className="mt-2 mb-4 font-medium">Añade un anime a «Viendo» y lo tendrás aquí para seguir por donde ibas.</p>
          <Link href="/search" className="inline-flex items-center min-h-11 px-5 bg-tinta text-white font-black hover:bg-panel">Buscar anime</Link>
        </div>
      </div>
    </Vineta>
  );
  const props = (anime, tamano) => ({ anime, tamano, datos: datosDe(anime), onSumar: () => onSumar(anime) });
  return (
    <div className={`grid gap-8 ${otros.length ? 'lg:grid-cols-[1.75fr_1fr]' : ''}`}>
      <EnMarcha key={primero.id_anime} {...props(primero, 'grande')} />
      {otros.length > 0 && (
        <div className={`grid gap-x-5 gap-y-8 content-start lg:grid-cols-1 ${otros.length > 1 ? 'grid-cols-2' : ''}`}>
          {otros.map((anime) => <EnMarcha key={anime.id_anime} {...props(anime, 'normal')} />)}
        </div>
      )}
    </div>
  );
}
