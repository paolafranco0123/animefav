import Link from 'next/link';

export function Avatar({ usuario, alt = '', className = 'w-11 h-11 text-lg' }) {
  return (
    <div className={`${className} overflow-hidden border-2 border-white shrink-0 grid place-items-center bg-rosa text-tinta font-titulo`}>
      {usuario.avatar
        ? <img src={usuario.avatar} alt={alt} className="w-full h-full object-cover" />
        : usuario.nombre[0]?.toUpperCase()}
    </div>
  );
}

// Enlace al perfil público de un usuario
export function FilaUsuario({ usuario }) {
  return (
    <Link href={`/u/${usuario.username}`} className="group flex items-center gap-3 p-3 bg-panel hover:bg-white hover:text-tinta transition-colors">
      <Avatar usuario={usuario} />
      <span className="min-w-0">
        <span className="block font-bold truncate">{usuario.nombre}</span>
        <span className="block text-sm font-medium text-humo truncate group-hover:text-tinta">@{usuario.username}</span>
      </span>
    </Link>
  );
}
