import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import toast from 'react-hot-toast';
import { puntuacionesAPI } from '@/lib/api';

const NOTAS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export default function MiNota({ anilistId, animeId, asegurarGuardado }) {
  const cliente = useQueryClient();
  const [encima, setEncima] = useState(0); // la estrella que señala el ratón
  const clave = ['puntuacion', anilistId];
  const { data } = useQuery({
    queryKey: clave,
    queryFn: () => puntuacionesAPI.getMyRating(animeId).then((r) => r.data).catch((error) => {
      if (error.response?.status === 404) return null; // todavía no lo ha puntuado
      throw error;
    }),
    enabled: !!animeId
  });

  const puntuar = useMutation({
    mutationFn: async (valor) => puntuacionesAPI.rate(await asegurarGuardado(), valor),
    onSuccess: (_, valor) => {
      cliente.setQueryData(clave, (antes) => ({ ...antes, valor }));
      cliente.invalidateQueries({ queryKey: ['my-ratings'] });
      cliente.invalidateQueries({ queryKey: ['stats'] });
      toast.success('Puntuación guardada');
    },
    onError: () => toast.error('Error al guardar puntuación')
  });
  const nota = puntuar.isPending ? puntuar.variables : data?.valor || 0;

  return (
    <section aria-labelledby="mi-nota">
      <div className="flex items-baseline gap-3 mb-1">
        <h2 id="mi-nota" className="font-bold">Mi puntuación</h2>
        {nota > 0 ? <p className="font-titulo text-xl leading-none">{nota}/10</p> : <p className="text-sm text-humo font-medium">Sin puntuar</p>}
      </div>
      <div className="flex max-w-md -mx-1.5" onMouseLeave={() => setEncima(0)}>
        {NOTAS.map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`Puntuar con ${n}`}
            aria-pressed={n === nota}
            disabled={puntuar.isPending}
            onClick={() => puntuar.mutate(n)}
            onMouseEnter={() => setEncima(n)}
            className="flex-1 grid place-items-center h-11 focus-visible:outline-3 focus-visible:outline-white"
          >
            <Star size={24} aria-hidden="true" className={n <= (encima || nota) ? 'fill-sol text-sol' : 'text-humo'} />
          </button>
        ))}
      </div>
    </section>
  );
}
