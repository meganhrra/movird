import type { Ruta } from '../services/ruta.service';
import { indicacion } from './indicaciones';
import type { Avance } from './navegacion';

// Cada maniobra se avisa al quedar como la próxima, otra vez a 250 m y la última a 60 m. Con la
// ubicación cada 2 s y un carro en la ciudad (unos 40 km/h, 11 m/s), 60 m dan unos 5 s para
// oír el aviso antes de girar
export const AVISO_ANTES_M = 250;
export const AVISO_AHORA_M = 60;

const ORDINALES = [
  'primera',
  'segunda',
  'tercera',
  'cuarta',
  'quinta',
  'sexta',
  'séptima',
  'octava',
  'novena',
];

// En voz se dice "metros" completo y se redondea más que en pantalla
export function metrosEnVoz(metros: number): string {
  const cada = metros < 100 ? 10 : 50;
  const redondo = Math.round(metros / cada) * cada;
  if (redondo < 1000) {
    return `${redondo} metros`;
  }
  const km = Math.round(metros / 100) / 10;
  return km === 1 ? '1 kilómetro' : `${String(km).replace('.', ',')} kilómetros`;
}

// Lo que se lee de la próxima maniobra. A diferencia del cartel, la calle va con su nombre
// completo y la salida de la rotonda en palabras
export function fraseDeVoz(avance: Avance, destino: string): string {
  const { paso, hastaElPaso } = avance;
  let frase = indicacion(paso, destino).accion.replace(
    /(\d+)\.ª/,
    (numero, n: string) => ORDINALES[Number(n) - 1] ?? numero,
  );
  if (paso.tipo !== 'arrive' && paso.calle) {
    frase += ` hacia ${paso.calle}`;
  }
  return hastaElPaso > AVISO_AHORA_M
    ? `En ${metrosEnVoz(hastaElPaso)}, ${frase.charAt(0).toLowerCase()}${frase.slice(1)}`
    : frase;
}

// Recuerda qué se avisó de la próxima maniobra para no repetirlo con cada posición
export class AvisosDeVoz {
  private ruta: Ruta | null = null;
  private indice = -1;
  private tramoDicho = Infinity;

  // La frase que toca decir ahora, o null si ya se dijo
  siguiente(ruta: Ruta, avance: Avance, destino: string): string | null {
    if (ruta !== this.ruta || avance.indice !== this.indice) {
      this.ruta = ruta;
      this.indice = avance.indice;
      this.tramoDicho = Infinity;
    }
    const tramo =
      avance.hastaElPaso <= AVISO_AHORA_M ? 0 : avance.hastaElPaso <= AVISO_ANTES_M ? 1 : 2;
    if (tramo >= this.tramoDicho) {
      return null;
    }
    this.tramoDicho = tramo;
    return fraseDeVoz(avance, destino);
  }
}
