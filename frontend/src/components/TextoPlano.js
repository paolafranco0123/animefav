import { Fragment } from 'react';

const ENLACES = /(https:\/\/[^\s<>"']+)/;
// «(ver https://web.com).» no debe incluir el paréntesis ni el punto en el enlace.
const COLA = /[.,;:!?)\]}»]+$/;

const esEnlace = (valor) => {
  if (!URL.canParse(valor)) return false;
  const { protocol, username, password } = new URL(valor);
  return protocol === 'https:' && !username && !password;
};

// Texto escrito por usuarios. React lo muestra como texto, nunca como HTML; lo único que se
// convierte son las direcciones https, y se ve siempre la dirección real a la que llevan.
export default function TextoPlano({ children }) {
  return (
    <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
      {children.split(ENLACES).map((trozo, i) => {
        const cola = trozo.match(COLA)?.[0] ?? '';
        const direccion = trozo.slice(0, trozo.length - cola.length);
        // split deja en las posiciones impares lo que coincide con ENLACES
        if (i % 2 === 0 || !esEnlace(direccion)) return <Fragment key={i}>{trozo}</Fragment>;
        return (
          <Fragment key={i}>
            <a href={direccion} target="_blank" rel="noopener noreferrer nofollow" className="text-rose-400 hover:text-rose-300 underline underline-offset-2">
              {direccion}
            </a>
            {cola}
          </Fragment>
        );
      })}
    </p>
  );
}
