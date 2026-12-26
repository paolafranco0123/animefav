'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { authAPI } from '@/lib/api';
import Pagina, { Cargando, Vacio } from '@/components/Pagina';

const BOTON = 'inline-flex items-center min-h-11 px-5 mt-2 bg-rosa text-tinta font-black hover:bg-rosa-claro transition-colors';

function Verificacion() {
  const token = useSearchParams().get('token');
  const router = useRouter();
  const [estado, setEstado] = useState(token ? 'cargando' : 'error'); // cargando, verificada o error

  useEffect(() => {
    if (!token) return;
    authAPI.verifyEmail(token).then(() => setEstado('verificada')).catch(() => setEstado('error'));
  }, [token]);

  useEffect(() => {
    if (estado !== 'verificada') return;
    const espera = setTimeout(() => router.push('/login'), 3000);
    return () => clearTimeout(espera);
  }, [estado, router]);

  if (estado === 'cargando') return <><Cargando /><p className="text-center font-medium">Verificando tu cuenta...</p></>;
  return estado === 'verificada' ? (
    <Vacio titulo="¡Cuenta verificada!">
      <p className="text-humo font-medium">Ya puedes entrar. Te llevamos al login en unos segundos.</p>
      <Link href="/login" className={BOTON}>Ir al login</Link>
    </Vacio>
  ) : (
    <Vacio titulo="Enlace no válido">
      <p className="text-humo font-medium">El enlace de verificación no es correcto o ya se ha usado. Si ya verificaste tu cuenta, entra con normalidad.</p>
      <Link href="/login" className={BOTON}>Volver al login</Link>
    </Vacio>
  );
}

// useSearchParams solo existe en el navegador: sin Suspense, "next build" falla.
export default function VerifyPage() {
  return (
    <Pagina ancho="max-w-xl">
      <Suspense><Verificacion /></Suspense>
    </Pagina>
  );
}
