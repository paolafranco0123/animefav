'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import Boton from '@/components/Boton';

const IMAGENES = ['jujutsu', 'fullmetal', 'kimetsu', 'blue-lock', 'one-piece', 'shangri-la', 'shingeki', 'death-note', 'hunter']
  .map((nombre) => `/login/${nombre}.jpg`);

function Campo({ nombre, ayuda, ...props }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={props.name} className="font-bold">{nombre}</label>
      <input id={props.name} aria-describedby={ayuda && `${props.name}-ayuda`} className="campo w-full min-h-12" {...props} />
      {ayuda && <p id={`${props.name}-ayuda`} className="text-sm text-humo font-medium">{ayuda}</p>}
    </div>
  );
}

export default function LoginPage() {
  const [entrar, setEntrar] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [registrado, setRegistrado] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ nombre: '', username: '', email: '', password: '', fecha_nacimiento: '' });
  const { login, register } = useAuth();
  const router = useRouter();

  const campo = (name) => ({ name, value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });
  const cambiarModo = (valor) => { setEntrar(valor); setError(''); };

  const enviar = async (e) => {
    e.preventDefault();
    setEnviando(true);
    setError('');
    try {
      if (entrar) {
        await login(form.email, form.password);
        router.push('/');
      } else {
        await register(form);
        setRegistrado(true);
        setEntrar(true);
      }
    } catch (err) {
      setError(err.response?.status === 403
        ? 'Debes verificar tu email antes de entrar'
        : err.response?.data?.error || (err.response ? 'Algo ha salido mal. Inténtalo de nuevo.' : 'No se ha podido conectar con el servidor. Inténtalo en un minuto.'));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <main className="min-h-screen bg-tinta text-white font-texto lg:grid lg:grid-cols-2">
      {/* Página de manga: en el móvil solo se ve la primera tira */}
      <div aria-hidden="true" className="grid grid-cols-3 gap-1 lg:gap-1.5 bg-white border-b-4 border-white lg:border-b-0 lg:border-r-8 lg:sticky lg:top-0 lg:h-screen lg:grid-rows-3">
        {IMAGENES.map((src, i) => (
          <div key={src} className={`h-36 lg:h-auto min-h-0 overflow-hidden bg-panel ${i > 2 ? 'hidden lg:block' : ''}`}>
            <img src={src} alt="" className="w-full h-full object-cover" />
          </div>
        ))}
      </div>

      <div className="flex items-center justify-center px-5 py-10 lg:px-12">
        <div className="w-full max-w-md">
          <h1 className="font-titulo text-4xl lg:text-5xl leading-tight">AnimeFav</h1>
          <p className="mt-2 mb-8 text-humo font-medium">Apunta por qué episodio vas, puntúa lo que ves y encuentra qué ver después.</p>

          <div className="grid grid-cols-2 gap-2 mb-6">
            <Boton variante={entrar ? 'papel' : 'linea'} aria-pressed={entrar} onClick={() => cambiarModo(true)} className="px-2!">Iniciar sesión</Boton>
            <Boton variante={entrar ? 'linea' : 'papel'} aria-pressed={!entrar} onClick={() => cambiarModo(false)} className="px-2!">Registrarse</Boton>
          </div>

          {registrado && entrar && (
            <div role="status" className="mb-6 p-4 bg-panel border-4 border-white">
              <p className="font-titulo text-lg leading-tight">Revisa tu email</p>
              <p className="mt-1 font-medium">Te hemos enviado un enlace. Ábrelo para verificar tu cuenta y vuelve aquí para entrar.</p>
            </div>
          )}

          <form onSubmit={enviar} className="grid gap-5">
            {!entrar && (
              <>
                <Campo nombre="Nombre" type="text" required autoComplete="name" {...campo('nombre')} />
                <Campo nombre="Nombre de usuario" ayuda="Letras sin tilde, números o _. Será la dirección de tu perfil y lo verán los demás." type="text" required minLength={3} maxLength={20} autoCapitalize="none" autoComplete="off" spellCheck={false} {...campo('username')} />
              </>
            )}
            <Campo nombre="Email" type="email" required autoComplete="email" {...campo('email')} />
            <Campo nombre="Contraseña" type="password" required autoComplete={entrar ? 'current-password' : 'new-password'} {...campo('password')} />
            {!entrar && <Campo nombre="Fecha de nacimiento (opcional)" type="date" {...campo('fecha_nacimiento')} />}
            {error && <p role="alert" className="font-bold text-rosa-claro">{error}</p>}
            <Boton type="submit" disabled={enviando} className="min-h-12">{enviando ? 'Un momento...' : entrar ? 'Entrar' : 'Crear cuenta'}</Boton>
          </form>
        </div>
      </div>
    </main>
  );
}
