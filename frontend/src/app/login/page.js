'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import toast from 'react-hot-toast';

const ANIME_IMAGES = ['jujutsu', 'fullmetal', 'kimetsu', 'blue-lock', 'one-piece', 'shangri-la', 'shingeki', 'death-note', 'hunter']
  .map((nombre) => `/login/${nombre}.jpg`);

export default function LoginPage() {
  const [isLogin, setIsLogin] = useState(true);
const [loading, setLoading] = useState(false);
const [registroExitoso, setRegistroExitoso] = useState(false);  // ← aquí
const [form, setForm] = useState({ nombre: '', username: '', email: '', password: '', fecha_nacimiento: '' });
  const { login, register } = useAuth();
  const router = useRouter();

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isLogin) {
        await login(form.email, form.password);
        toast.success('¡Bienvenido de vuelta!');
        router.push('/');
     } else {
  await register(form);
  setIsLogin(true);
  setRegistroExitoso(true);
}
    } catch (error) {
  const msg = error.response?.data?.error || 'Algo salió mal';
  if (error.response?.status === 403) {
    toast.error('Debes verificar tu email antes de entrar', { duration: 5000 });
  } else {
    toast.error(msg);
  }
} finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">

      {/* ── Panel izquierdo: mosaico + texto ── */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden flex-col justify-end">

        {/* Mosaico estático 3x3 */}
        <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 gap-[3px] bg-gray-950">
          {ANIME_IMAGES.map((src, i) => (
            <div key={i} className="overflow-hidden">
              <img src={src} alt="" className="w-full h-full object-cover" />
            </div>
          ))}
        </div>

        {/* Overlay oscuro */}
        <div className="absolute inset-0 bg-gray-950/60" />
        <div className="absolute inset-0 bg-gradient-to-t from-gray-950 via-gray-950/30 to-transparent" />
        <div className="absolute inset-y-0 right-0 w-16 bg-gradient-to-r from-transparent to-gray-950" />

        {/* Texto sobre el mosaico */}
        <div className="relative z-10 p-12 pb-16">
          <div className="w-10 h-0.5 bg-red-500 mb-5" />
          <h2 className="text-4xl font-black text-white leading-tight mb-4 tracking-tight">
            Todo tu anime.<br />
            <span className="text-rose-500">Un solo lugar.</span>
          </h2>
          <p className="text-gray-400 text-sm leading-relaxed max-w-xs">
            Sigue tus series, puntúa lo que ves y descubre qué ver después.
          </p>
        </div>
      </div>

      {/* ── Panel derecho: formulario ── */}
      <div className="w-full lg:w-1/2 bg-gray-950 flex items-center justify-center px-8 py-12 relative">

        {/* Glows */}
        <div className="absolute top-1/4 left-1/4 w-80 h-80 bg-rose-900/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-rose-900/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative w-full max-w-md">

          {/* Logo */}
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-white tracking-tight">
              Anime<span className="text-rose-500">Fav</span>
            </h1>
            <p className="text-gray-400 mt-2 text-sm">Tu lista de anime, a tu manera</p>
          </div>

          {/* Card */}
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 shadow-2xl">

            {/* Tabs */}
            <div className="flex mb-8 bg-gray-800 rounded-xl p-1">
              <button
                onClick={() => setIsLogin(true)}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                  isLogin ? 'bg-rose-600 text-white shadow' : 'text-gray-400 hover:text-white'
                }`}
              >
                Iniciar sesión
              </button>
              <button
                onClick={() => setIsLogin(false)}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                  !isLogin ? 'bg-rose-600 text-white shadow' : 'text-gray-400 hover:text-white'
                }`}
              >
                Registrarse
              </button>
            </div>
{registroExitoso && (
  <div className="bg-blue-900/20 border border-blue-500/30 rounded-xl px-4 py-3 mb-4 text-center">
    <p className="text-blue-400 text-sm font-medium">📧 Revisa tu email</p>
    <p className="text-gray-400 text-xs mt-1">Te hemos enviado un enlace de verificación. Debes verificar tu cuenta antes de iniciar sesión.</p>
  </div>
)}
            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {!isLogin && (
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Nombre</label>
                  <input
                    type="text"
                    name="nombre"
                    value={form.nombre}
                    onChange={handleChange}
                    required={!isLogin}
                    placeholder="Tu nombre"
                    className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-rose-500 transition-colors"
                  />
                </div>
              )}

              {!isLogin && (
                <div>
                  <label htmlFor="username" className="block text-sm text-gray-400 mb-1">Nombre de usuario</label>
                  <input
                    id="username"
                    type="text"
                    name="username"
                    value={form.username}
                    onChange={handleChange}
                    required
                    minLength={3}
                    maxLength={20}
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="tu_usuario"
                    className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-rose-500 transition-colors"
                  />
                  <p className="text-gray-600 text-xs mt-1">Letras sin tilde, números o _. Será la dirección de tu perfil y lo verán los demás.</p>
                </div>
              )}

              <div>
                <label className="block text-sm text-gray-400 mb-1">Email</label>
                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  required
                  placeholder="tu@email.com"
                  className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-rose-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1">password</label>
                <input
                  type="password"
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  required
                  placeholder="••••••••"
                  className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-rose-500 transition-colors"
                />
              </div>

              {!isLogin && (
                <div>
                  <label className="block text-sm text-gray-400 mb-1">
                    Fecha de nacimiento <span className="text-gray-600"></span>
                  </label>
                  <input
                    type="date"
                    name="fecha_nacimiento"
                    value={form.fecha_nacimiento}
                    onChange={handleChange}
                    className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-rose-500 transition-colors"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-3 rounded-xl transition-colors mt-2"
              >
                {loading ? 'Cargando...' : isLogin ? 'Iniciar sesión' : 'Crear cuenta'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}