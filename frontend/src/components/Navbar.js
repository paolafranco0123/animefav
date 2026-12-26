'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Search, List, BarChart2, Calendar, User, LogOut, Menu, X, Home, Shield, Users } from 'lucide-react';

const NAV_LINKS = [
  { href: '/',         label: 'Inicio',     icon: Home },
  { href: '/search',   label: 'Buscar',     icon: Search },
  { href: '/lists',    label: 'Listas',     icon: List },
  { href: '/stats',    label: 'Stats',      icon: BarChart2 },
  { href: '/calendar', label: 'Calendario', icon: Calendar },
  { href: '/usuarios', label: 'Usuarios',   icon: Users },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  return (
    <nav className="sticky top-0 z-50 bg-tinta font-texto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">

          {/* Logo */}
          <Link href="/" className="font-titulo text-xl text-white shrink-0">AnimeFav</Link>

          {/* Links desktop — iconos + texto */}
        
          <div className="hidden lg:flex items-center gap-1">
            {NAV_LINKS.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium transition-colors ${
                  pathname === href
                    ? 'bg-rosa text-tinta font-black'
                    : 'text-humo hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon size={15} />
                <span>{label}</span>
              </Link>
            ))}
          </div>

          {/* Derecha desktop */}
          <div className="hidden lg:flex items-center gap-1">
            {user ? (
              <>
                {user.rol === 'admin' && (
  <Link
    href="/admin"
    className={`flex items-center gap-1.5 px-3 py-2 text-sm transition-colors ${
      pathname === '/admin'
        ? 'bg-rosa text-tinta font-black'
        : 'text-humo hover:text-white hover:bg-white/5'
    }`}
  >
    <Shield size={15} />
    <span>Admin</span>
  </Link>
)}
                <Link
                  href="/profile"
                  className={`flex items-center gap-2 px-3 py-2 text-sm transition-colors ${
                    pathname === '/profile'
                      ? 'bg-rosa text-tinta font-black'
                      : 'text-humo hover:text-white hover:bg-white/5'
                  }`}
                >
                  {user.avatar ? (
  <img src={user.avatar} alt="avatar" className="w-7 h-7 border-2 border-white object-cover" />
) : (
  <User size={15} />
)}
<span className="font-medium max-w-[80px] truncate">{user.nombre}</span>
                </Link>
                <button
                  onClick={handleLogout}
                  aria-label="Cerrar sesión"
                  className="grid place-items-center w-11 h-11 text-humo hover:text-white transition-colors"
                >
                  <LogOut size={15} />
                </button>
              </>
            ) : (
              <Link href="/login" className="inline-flex items-center min-h-11 px-5 bg-rosa text-tinta font-black hover:bg-rosa-claro transition-colors">
                Iniciar sesión
              </Link>
            )}
          </div>

          {/* Botón menú móvil */}
          <button onClick={() => setMenuOpen(!menuOpen)} aria-label="Menú" aria-expanded={menuOpen} className="lg:hidden grid place-items-center w-11 h-11 -mr-2 text-white hover:text-rosa-claro">
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Menú móvil */}
      {menuOpen && (
        <div className="lg:hidden border-y-4 border-white bg-tinta px-4 py-3 space-y-1">
          {NAV_LINKS.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setMenuOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium transition-colors ${
                pathname === href
                  ? 'bg-rosa text-tinta font-black'
                  : 'text-humo hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon size={16} />
              {label}
            </Link>
          ))}
          <div className="border-t-2 border-linea pt-2 mt-2">
            {user ? (
              <>
              {user.rol === 'admin' && (
                <Link href="/admin" onClick={() => setMenuOpen(false)} className="flex items-center gap-3 px-3 py-2.5 text-sm text-humo hover:text-white hover:bg-white/5">
                  <Shield size={16} />Admin
                </Link>
              )}
              <Link href="/profile" onClick={() => setMenuOpen(false)} className="flex items-center gap-3 px-3 py-2.5 text-sm text-humo hover:text-white hover:bg-white/5">
  {user.avatar ? (
    <img src={user.avatar} alt="avatar" className="w-7 h-7 border-2 border-white object-cover" />
  ) : (
    <User size={16} />
  )}
  {user.nombre}
                </Link>
                <button onClick={handleLogout} className="flex items-center gap-3 px-3 min-h-11 font-bold text-humo hover:text-white w-full">
                  <LogOut size={16} />Cerrar sesión
                </button>
              </>
            ) : (
              <Link href="/login" onClick={() => setMenuOpen(false)} className="flex items-center justify-center min-h-11 px-4 bg-rosa text-tinta font-black">
                Iniciar sesión
              </Link>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}