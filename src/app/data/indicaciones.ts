import type { Paso } from '../services/ruta.service';

export type Flecha =
  | 'recto'
  | 'izquierda'
  | 'derecha'
  | 'ligera-izquierda'
  | 'ligera-derecha'
  | 'vuelta-en-u'
  | 'rotonda'
  | 'llegada';

export interface Indicacion {
  flecha: Flecha;
  accion: string;
}

// Ionicons no trae flechas de giro, así que se dibujan aquí. Se registran con addIcons y se usan
// como cualquier ion-icon; el trazo toma el color del texto
const TRAZO =
  "class='ionicon-fill-none' stroke-width='2.25' stroke-linecap='round' stroke-linejoin='round'";
const svg = (...partes: string[]) =>
  `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' class='ionicon'>${partes.join('')}</svg>`;
const linea = (d: string) => `<path ${TRAZO} d='${d}'/>`;

export const ICONOS_DE_GIRO: Record<string, string> = {
  'giro-recto': svg(linea('M12 20V5'), linea('M7 10l5-5 5 5')),
  'giro-izquierda': svg(linea('M17 20v-8a3 3 0 0 0-3-3H5'), linea('M9 5L5 9l4 4')),
  'giro-derecha': svg(linea('M7 20v-8a3 3 0 0 1 3-3h9'), linea('M15 5l4 4-4 4')),
  'giro-ligera-izquierda': svg(linea('M15 20v-6L7.5 6.5'), linea('M13 6H7v6')),
  'giro-ligera-derecha': svg(linea('M9 20v-6l7.5-7.5'), linea('M11 6h6v6')),
  'giro-vuelta-en-u': svg(linea('M16 20v-9a4 4 0 0 0-8 0v5'), linea('M4.5 12.5L8 16l3.5-3.5')),
  'giro-rotonda': svg(
    `<circle ${TRAZO} cx='12' cy='11' r='4'/>`,
    linea('M12 20v-5'),
    linea('M14.8 8.2L19 4'),
    linea('M15 4h4v4'),
  ),
};

// Nombre del ion-icon de cada flecha. La llegada usa el pin de los parqueos
export function iconoDeFlecha(flecha: Flecha): string {
  return flecha === 'llegada' ? 'location-sharp' : `giro-${flecha}`;
}

const LADOS: Record<string, { flecha: Flecha; giro: string; lado: string }> = {
  left: { flecha: 'izquierda', giro: 'Gira a la izquierda', lado: 'a la izquierda' },
  'sharp left': { flecha: 'izquierda', giro: 'Gira a la izquierda', lado: 'a la izquierda' },
  'slight left': {
    flecha: 'ligera-izquierda',
    giro: 'Gira un poco a la izquierda',
    lado: 'a la izquierda',
  },
  right: { flecha: 'derecha', giro: 'Gira a la derecha', lado: 'a la derecha' },
  'sharp right': { flecha: 'derecha', giro: 'Gira a la derecha', lado: 'a la derecha' },
  'slight right': {
    flecha: 'ligera-derecha',
    giro: 'Gira un poco a la derecha',
    lado: 'a la derecha',
  },
  uturn: { flecha: 'vuelta-en-u', giro: 'Da la vuelta en U', lado: '' },
  straight: { flecha: 'recto', giro: 'Sigue derecho', lado: '' },
};

const SIN_GIRO = LADOS['straight'];

// Qué hacer en un paso de la ruta. Los tipos y los modificadores son los de OSRM
// (https://project-osrm.org/docs/v5.24.0/api/#stepmaneuver-object); un tipo nuevo se trata como
// un giro, como pide su documentación
export function indicacion(paso: Paso, destino = 'tu destino'): Indicacion {
  const lado = (paso.modificador && LADOS[paso.modificador]) || SIN_GIRO;
  const conLado = (texto: string) => (lado.lado ? `${texto} ${lado.lado}` : texto);
  switch (paso.tipo) {
    case 'depart':
      return { flecha: 'recto', accion: 'Sal por' };
    case 'arrive':
      return { flecha: 'llegada', accion: `Llegas a ${destino}` };
    case 'new name':
    case 'notification':
      return { flecha: 'recto', accion: 'Sigue derecho' };
    case 'roundabout':
    case 'rotary':
      return {
        flecha: 'rotonda',
        accion: paso.salida
          ? `En la rotonda, toma la ${paso.salida}.ª salida`
          : 'Entra en la rotonda',
      };
    case 'exit roundabout':
    case 'exit rotary':
      return { flecha: lado.flecha, accion: 'Sal de la rotonda' };
    case 'end of road':
      return { flecha: lado.flecha, accion: `Al final, ${lado.giro.toLowerCase()}` };
    case 'fork':
      return { flecha: lado.flecha, accion: conLado('En la bifurcación, mantente') };
    case 'merge':
      return { flecha: lado.flecha, accion: conLado('Incorpórate') };
    case 'on ramp':
      return { flecha: lado.flecha, accion: conLado('Toma la rampa') };
    case 'off ramp':
      return { flecha: lado.flecha, accion: conLado('Toma la salida') };
    default:
      return { flecha: lado.flecha, accion: lado.giro };
  }
}

// En pantalla, las avenidas van abreviadas, como en los letreros
export function nombreCorto(calle: string): string {
  return calle.replace(/^Avenida\b/, 'Av.');
}
