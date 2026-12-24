// Correspondencia entre los animes guardados y sus fichas de AniList.
const { emparejar } = require('../src/scripts/rellenarAnilistId');

const anime = (id_anime, mal_id) => ({ id_anime, mal_id, titulo: `Anime ${id_anime}` });

describe('emparejar', () => {
  it('asigna la ficha cuando solo hay una', () => {
    expect(emparejar([anime(2, 38524)], [{ mal_id: 38524, anilist_id: 104578 }])).toEqual({
      pares: [{ id_anime: 2, anilist_id: 104578 }], problemas: [],
    });
  });

  it('usa la ficha elegida para Steel Ball Run', () => {
    const fichas = [{ mal_id: 61469, anilist_id: 210482 }, { mal_id: 61469, anilist_id: 190327 }];
    expect(emparejar([anime(1, 61469)], fichas).pares).toEqual([{ id_anime: 1, anilist_id: 190327 }]);
  });

  it('no adivina: avisa si no hay ficha o hay varias', () => {
    const fichas = [{ mal_id: 7, anilist_id: 70 }, { mal_id: 7, anilist_id: 71 }];
    const { pares, problemas } = emparejar([anime(3, 7), anime(4, 8)], fichas);
    expect(pares).toEqual([]);
    expect(problemas).toHaveLength(2);
  });
});
