import { Globe, Lock } from 'lucide-react';

// Indica si la lista se ve en el perfil público
export default function Privacidad({ publica }) {
  const Icono = publica ? Globe : Lock;
  return <span className="inline-flex items-center gap-1.5"><Icono size={14} aria-hidden="true" /> {publica ? 'Pública' : 'Privada'}</span>;
}
