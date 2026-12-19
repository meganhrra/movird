import type { Paso, Ruta } from '../services/ruta.service';
import { distanciaMetros } from './geo';
import { Coordenadas } from './parqueos';

// Más lejos que esto de la ruta (o que la precisión del GPS, si es peor), te saliste del camino
export const FUERA_DE_RUTA_M = 40;

export interface Avance {
  // La próxima maniobra (ruta.pasos[indice]); al final es la llegada
  paso: Paso;
  indice: number;
  hastaElPaso: number; // metros por la ruta
  restante: number; // metros por la ruta hasta el parqueo
  duracionRestante: number; // segundos
  lejos: number; // metros entre tú y la ruta
  // Lo que falta de la ruta, desde el punto de la ruta más cercano a ti
  camino: Coordenadas[];
}

interface Medidas {
  acumulado: number[]; // metros desde el inicio hasta cada punto de la línea
  enPaso: number[]; // metros desde el inicio hasta cada maniobra
}

const medidasPorRuta = new WeakMap<Ruta, Medidas>();

function medir(ruta: Ruta): Medidas {
  let medidas = medidasPorRuta.get(ruta);
  if (!medidas) {
    const acumulado = [0];
    for (let i = 1; i < ruta.linea.length; i++) {
      acumulado.push(acumulado[i - 1] + distanciaMetros(ruta.linea[i - 1], ruta.linea[i]));
    }
    // OSRM pone cada maniobra en un punto de la línea; se busca el más cercano
    const enPaso = ruta.pasos.map((paso) => {
      let mejor = 0;
      ruta.linea.forEach((punto, i) => {
        if (distanciaMetros(punto, paso.punto) < distanciaMetros(ruta.linea[mejor], paso.punto)) {
          mejor = i;
        }
      });
      return acumulado[mejor];
    });
    medidas = { acumulado, enPaso };
    medidasPorRuta.set(ruta, medidas);
  }
  return medidas;
}

// En distancias de cientos de metros la Tierra se puede tratar como plana: x hacia el este e
// y hacia el norte, en metros desde el punto a
function aPlano(a: Coordenadas, punto: Coordenadas): [number, number] {
  const metrosPorGrado = 111_320;
  return [
    (punto.lng - a.lng) * metrosPorGrado * Math.cos((a.lat * Math.PI) / 180),
    (punto.lat - a.lat) * metrosPorGrado,
  ];
}

// Dónde vas en la ruta: el punto de la ruta más cercano a ti, lo que falta y la próxima maniobra
export function avanceEnRuta(ruta: Ruta, tu: Coordenadas): Avance {
  const { acumulado, enPaso } = medir(ruta);
  let recorrido = 0;
  let lejos = Infinity;
  let tramo = 0;
  let cercano = ruta.linea[0];

  for (let i = 0; i < ruta.linea.length - 1; i++) {
    const a = ruta.linea[i];
    const [bx, by] = aPlano(a, ruta.linea[i + 1]);
    const [px, py] = aPlano(a, tu);
    const largo = bx * bx + by * by;
    const t = largo ? Math.min(1, Math.max(0, (px * bx + py * by) / largo)) : 0;
    const distancia = Math.hypot(px - t * bx, py - t * by);
    if (distancia < lejos) {
      lejos = distancia;
      tramo = i;
      recorrido = acumulado[i] + t * (acumulado[i + 1] - acumulado[i]);
      const b = ruta.linea[i + 1];
      cercano = { lat: a.lat + t * (b.lat - a.lat), lng: a.lng + t * (b.lng - a.lng) };
    }
  }

  // La primera maniobra es la salida: nunca es la próxima
  const siguiente = enPaso.findIndex((metros, i) => i > 0 && metros > recorrido);
  const k = siguiente === -1 ? ruta.pasos.length - 1 : siguiente;
  const total = acumulado[acumulado.length - 1];

  // Tiempo: lo que falta del paso actual, en proporción, más los pasos que vienen
  const actual = k - 1;
  const largoActual = enPaso[k] - enPaso[actual];
  const queda = largoActual > 0 ? (enPaso[k] - recorrido) / largoActual : 0;
  const duracionRestante =
    Math.max(0, queda) * ruta.pasos[actual].duracion +
    ruta.pasos.slice(k).reduce((suma, paso) => suma + paso.duracion, 0);

  return {
    paso: ruta.pasos[k],
    indice: k,
    hastaElPaso: Math.max(0, enPaso[k] - recorrido),
    restante: Math.max(0, total - recorrido),
    duracionRestante,
    lejos,
    camino: [cercano, ...ruta.linea.slice(tramo + 1)],
  };
}

export function fueraDeRuta(avance: Avance, precision: number): boolean {
  return avance.lejos > Math.max(FUERA_DE_RUTA_M, precision);
}
