'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { MessageCircle, MessageCircleOff, Star, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@/context/AuthContext';
import { adminAPI } from '@/lib/api';
import AvisoAnilist from '@/components/AvisoAnilist';
import { BarrasHorizontales, Columnas } from '@/components/Barras';
import Boton from '@/components/Boton';
import Dialogo from '@/components/Dialogo';
import Pagina, { Cabecera, Cargando, Titulo, Vacio } from '@/components/Pagina';
import ReportesForo from '@/components/ReportesForo';
import { Cifras } from '@/components/Resumen';
import { Avatar } from '@/components/Usuario';

const PESTANAS = [['dashboard', 'Dashboard'], ['usuarios', 'Usuarios'], ['resenias', 'Reseñas'], ['reportes', 'Reportes'], ['estadisticas', 'Estadísticas']];
const DIAS = 7;
const ICONO = 'grid place-items-center w-11 h-11 shrink-0 transition-colors disabled:opacity-50';

// Pide los datos de una pestaña y muestra la carga o el error
function Datos({ clave, pedir, children }) {
  const { data, error, refetch } = useQuery({ queryKey: [clave], queryFn: () => pedir().then((r) => r.data) });
  if (data) return children(data);
  return error ? <AvisoAnilist error={error} onReintentar={refetch} /> : <Cargando />;
}

// Los últimos días, también los que no tienen registros
const porDias = (registros) => Array.from({ length: DIAS }, (_, i) => {
  const dia = new Date();
  dia.setDate(dia.getDate() - DIAS + 1 + i);
  const mismo = ({ fecha }) => new Date(fecha).toDateString() === dia.toDateString();
  return {
    clave: dia.toDateString(),
    nombre: dia.toLocaleDateString('es-ES', { weekday: 'short' }),
    descripcion: dia.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }),
    valor: Number(registros.find(mismo)?.total) || 0
  };
});

function Resumen({ datos }) {
  return (
    <div className="grid gap-14">
      <Cifras cifras={[['Usuarios', datos.total_usuarios], ['Reseñas', datos.total_resenias], ['Notas', datos.total_puntuaciones]]} />
      <section aria-labelledby="registros" className="max-w-2xl">
        <Cabecera id="registros" titulo={`Registros de los últimos ${DIAS} días`} />
        <Columnas datos={porDias(datos.registros_por_dia || [])} />
      </section>
    </div>
  );
}

function Usuarios({ usuarios, onEliminar }) {
  const cliente = useQueryClient();
  const [busqueda, setBusqueda] = useState('');
  const alTerminar = (aviso) => ({
    onSuccess: (_, datos) => { toast.success(aviso(datos)); cliente.invalidateQueries({ queryKey: ['admin-usuarios'] }); },
    onError: (e) => toast.error(e?.response?.data?.error || 'No se ha podido guardar el cambio')
  });
  const cambiarRol = useMutation({ mutationFn: ({ id, rol }) => adminAPI.updateRol(id, rol), ...alTerminar(() => 'Rol actualizado') });
  const bloquear = useMutation({
    mutationFn: ({ id, bloqueado }) => adminAPI.bloquearEnForo(id, bloqueado),
    ...alTerminar(({ bloqueado }) => (bloqueado ? 'Usuario bloqueado del foro' : 'Usuario desbloqueado'))
  });
  const texto = busqueda.trim().toLowerCase();
  const visibles = usuarios.filter((u) => u.nombre.toLowerCase().includes(texto) || u.email.toLowerCase().includes(texto));

  return (
    <>
      <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar usuarios" placeholder="Buscar por nombre o email..." className="campo w-full mb-5" />
      {visibles.length === 0 && <Vacio titulo="No hay nadie con ese nombre o email" />}
      <ul className="grid gap-2">
        {visibles.map((u) => {
          const bloqueado = Boolean(u.bloqueado_foro);
          return (
            <li key={u.id_usuario} className="flex flex-wrap items-center gap-x-5 gap-y-3 p-3 bg-panel">
              <div className="flex items-center gap-3 flex-1 basis-72 min-w-0">
                <Avatar usuario={u} />
                <div className="min-w-0">
                  <p className="font-bold break-words">{u.nombre}</p>
                  <p className="text-sm text-humo font-medium break-all">{u.email}</p>
                </div>
              </div>
              <p className="text-sm text-humo font-medium sm:w-24">{u.total_listas} listas<br />{u.total_puntuaciones} notas</p>
              <div className="flex items-center gap-1 ml-auto">
                <select value={u.rol} disabled={cambiarRol.isPending} onChange={(e) => cambiarRol.mutate({ id: u.id_usuario, rol: e.target.value })} aria-label={`Rol de ${u.nombre}`} className="campo bg-tinta cursor-pointer">
                  <option value="user">Usuario</option>
                  <option value="admin">Admin</option>
                  <option value="demo">Demo</option>
                </select>
                {(u.rol !== 'admin' || bloqueado) && (
                  <button
                    type="button"
                    onClick={() => bloquear.mutate({ id: u.id_usuario, bloqueado: !bloqueado })}
                    disabled={bloquear.isPending}
                    aria-label={`${bloqueado ? 'Desbloquear' : 'Bloquear'} a ${u.nombre} en el foro`}
                    title={bloqueado ? 'Desbloquear en el foro' : 'Bloquear en el foro'}
                    className={`${ICONO} ${bloqueado ? 'bg-rosa text-tinta hover:bg-rosa-claro' : 'text-humo hover:text-white'}`}
                  >
                    {bloqueado ? <MessageCircleOff size={20} /> : <MessageCircle size={20} />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onEliminar({ mensaje: `Se eliminará la cuenta de «${u.nombre}» con todo lo que ha guardado. No se puede deshacer.`, ejecutar: () => adminAPI.deleteUsuario(u.id_usuario), aviso: 'Usuario eliminado', clave: 'admin-usuarios' })}
                  aria-label={`Eliminar a ${u.nombre}`}
                  title="Eliminar usuario"
                  className={`${ICONO} text-humo hover:text-rosa-claro`}
                >
                  <Trash2 size={20} />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Resenias({ resenias, onEliminar }) {
  if (resenias.length === 0) return <Vacio titulo="No hay reseñas todavía" />;
  return (
    <ul className="grid gap-3">
      {resenias.map((r) => (
        <li key={r.id_resenia} className="flex items-start gap-3 p-4 bg-panel">
          <div className="flex-1 min-w-0">
            <p className="font-bold break-words">{r.autor} sobre {r.anime}</p>
            <p className="text-sm text-humo font-medium">{new Date(r.fecha).toLocaleDateString('es-ES')}</p>
            <p className="mt-2 font-medium leading-relaxed whitespace-pre-line [overflow-wrap:anywhere]">{r.texto}</p>
          </div>
          <button
            type="button"
            onClick={() => onEliminar({ mensaje: `Se eliminará la reseña de ${r.autor} sobre «${r.anime}». No se puede deshacer.`, ejecutar: () => adminAPI.deleteResenia(r.id_resenia), aviso: 'Reseña eliminada', clave: 'admin-resenias' })}
            aria-label={`Eliminar la reseña de ${r.autor} sobre ${r.anime}`}
            title="Eliminar reseña"
            className={`${ICONO} -mt-1 -mr-1 text-humo hover:text-rosa-claro`}
          >
            <Trash2 size={20} />
          </button>
        </li>
      ))}
    </ul>
  );
}

function Estadisticas({ datos }) {
  const { animes_populares: populares = [], puntuaciones_promedio: notas = [], usuarios_activos: activos = [] } = datos;
  const vacio = <p className="text-humo font-medium">Todavía no hay datos suficientes.</p>;
  return (
    <div className="grid lg:grid-cols-2 gap-x-16 gap-y-14">
      <section aria-labelledby="populares" className="min-w-0">
        <Cabecera id="populares" titulo="En más listas" />
        {populares.length ? <BarrasHorizontales datos={populares.map((a) => ({ nombre: a.titulo, valor: Number(a.veces_en_listas) }))} /> : vacio}
      </section>
      <div className="grid gap-14 content-start min-w-0">
        <section aria-labelledby="mejores">
          <Cabecera id="mejores" titulo="Mejor puntuados" />
          {notas.length ? (
            <ul>
              {notas.map((a) => (
                <li key={a.titulo} className="flex items-center justify-between gap-4 py-3 border-b-2 border-linea">
                  <span className="min-w-0 font-bold break-words">{a.titulo}</span>
                  <span className="flex items-center gap-1.5 shrink-0 font-titulo"><Star size={16} fill="currentColor" className="text-sol" aria-hidden="true" />{Number(a.promedio).toLocaleString('es-ES', { maximumFractionDigits: 1 })}<span className="font-texto text-sm text-humo font-medium">({a.total_votos})</span></span>
                </li>
              ))}
            </ul>
          ) : vacio}
        </section>
        <section aria-labelledby="activos">
          <Cabecera id="activos" titulo="Usuarios más activos" />
          {activos.length ? (
            <ul className="grid gap-2">
              {activos.map((u, i) => (
                <li key={i} className="flex items-center gap-3 p-3 bg-panel">
                  <Avatar usuario={u} />
                  <div className="min-w-0">
                    <p className="font-bold break-words">{u.nombre}</p>
                    <p className="text-sm text-humo font-medium">{u.animes_en_listas} animes en listas, {u.puntuaciones} notas</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : vacio}
        </section>
      </div>
    </div>
  );
}

// Se monta de nuevo con cada petición de borrado
function Confirmar({ mensaje, ejecutar, aviso, clave, cerrar }) {
  const cliente = useQueryClient();
  const eliminar = useMutation({
    mutationFn: ejecutar,
    onSuccess: () => {
      toast.success(aviso);
      cliente.invalidateQueries({ queryKey: [clave] });
      cerrar();
    }
  });
  return (
    <>
      <p className="font-medium [overflow-wrap:anywhere]">{mensaje}</p>
      {eliminar.error && <p role="alert" className="font-medium text-rosa-claro">{eliminar.error.response?.data?.error || 'No se ha podido eliminar. Inténtalo de nuevo.'}</p>}
      <div className="flex flex-wrap gap-3">
        <Boton disabled={eliminar.isPending} onClick={() => eliminar.mutate()}>Eliminar</Boton>
        <Boton variante="linea" onClick={cerrar}>Cancelar</Boton>
      </div>
    </>
  );
}

export default function AdminPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [pestana, setPestana] = useState('dashboard');
  const [borrado, setBorrado] = useState(null); // lo que se ha pedido eliminar, a falta de confirmar

  useEffect(() => {
    if (!loading && user?.rol !== 'admin') router.push('/');
  }, [user, loading, router]);

  if (loading || user?.rol !== 'admin') return null;
  const cerrar = () => setBorrado(null);

  return (
    <Pagina>
      <Titulo>Administración</Titulo>
      <div className="flex flex-wrap gap-2 mb-8">
        {PESTANAS.map(([id, nombre]) => (
          <Boton key={id} variante={pestana === id ? 'papel' : 'linea'} aria-pressed={pestana === id} onClick={() => setPestana(id)} className="px-4!">{nombre}</Boton>
        ))}
      </div>

      {pestana === 'dashboard' && <Datos clave="admin-dashboard" pedir={adminAPI.getDashboard}>{(datos) => <Resumen datos={datos} />}</Datos>}
      {pestana === 'usuarios' && <Datos clave="admin-usuarios" pedir={adminAPI.getUsuarios}>{(datos) => <Usuarios usuarios={datos} onEliminar={setBorrado} />}</Datos>}
      {pestana === 'resenias' && <Datos clave="admin-resenias" pedir={adminAPI.getResenias}>{(datos) => <Resenias resenias={datos} onEliminar={setBorrado} />}</Datos>}
      {pestana === 'reportes' && <ReportesForo />}
      {pestana === 'estadisticas' && <Datos clave="admin-estadisticas" pedir={adminAPI.getEstadisticas}>{(datos) => <Estadisticas datos={datos} />}</Datos>}

      <Dialogo abierto={Boolean(borrado)} titulo="Confirmar" cabecera="¿Seguro que quieres eliminarlo?" onClose={cerrar}>
        {borrado && <Confirmar {...borrado} cerrar={cerrar} />}
      </Dialogo>
    </Pagina>
  );
}
