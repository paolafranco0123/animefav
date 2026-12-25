import Link from 'next/link';

export function Avatar({ usuario, className = 'w-10 h-10 text-sm' }) {
  return (
    <div className={`${className} rounded-full overflow-hidden border border-rose-500/20 shrink-0`}>
      {usuario.avatar ? (
        <img src={usuario.avatar} alt="" className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full bg-rose-600/20 flex items-center justify-center text-rose-400 font-bold">
          {usuario.nombre[0]?.toUpperCase()}
        </div>
      )}
    </div>
  );
}

// Enlace al perfil público de un usuario
export function FilaUsuario({ usuario }) {
  return (
    <Link
      href={`/u/${usuario.username}`}
      className="flex items-center gap-3 p-3 bg-gray-800/50 border border-gray-700/50 rounded-xl hover:border-rose-500/40 transition-colors"
    >
      <Avatar usuario={usuario} />
      <span className="min-w-0">
        <span className="block text-white text-sm font-semibold truncate">{usuario.nombre}</span>
        <span className="block text-gray-500 text-xs truncate">@{usuario.username}</span>
      </span>
    </Link>
  );
}
