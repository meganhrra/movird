import { Parqueo } from './parqueos';

// Mapa de demostración: una captura del centro de Santiago con los marcadores ya pintados.
// En la Unidad VI se cambia por Leaflet y OpenStreetMap, y los puntos saldrán de las coordenadas
export const IMAGEN_MAPA = {
  src: 'assets/img/mapa-santiago.webp',
  ancho: 3300,
  alto: 2795,
} as const;

export interface PuntoEnImagen {
  x: number; // fracción del ancho de la imagen
  y: number; // fracción del alto
}

function px(x: number, y: number): PuntoEnImagen {
  return { x: x / IMAGEN_MAPA.ancho, y: y / IMAGEN_MAPA.alto };
}

// Punta de cada marcador de la imagen. Los Jardines queda fuera de la captura
const MARCADORES: Readonly<Record<number, PuntoEnImagen>> = {
  1: px(1375, 1471), // Centro
  2: px(2005, 1567), // Calle del Sol
  3: px(2620, 823), // Monumento
  4: px(1891, 757), // Las Carreras
};

const TU = px(1213, 1927); // C. 16 de Agosto esq. C. R. Tolentino
const TOLENTINO_Y_DEL_SOL = px(1252, 1468);
const DEL_SOL_Y_FRANCIA = px(1630, 1512);
const TOLENTINO_Y_LAS_CARRERAS = px(1360, 600);
const LAS_CARRERAS = [px(1500, 625), px(1700, 660), px(1900, 698), px(2100, 735), px(2300, 770)];

// Recorridos de ejemplo en carro por las calles de la imagen. En la Unidad VI la ubicación
// sale del GPS y la ruta, de un servicio de rutas
const RECORRIDOS: Readonly<Record<number, readonly PuntoEnImagen[]>> = {
  1: [TU, TOLENTINO_Y_DEL_SOL],
  2: [TU, TOLENTINO_Y_DEL_SOL, DEL_SOL_Y_FRANCIA],
  3: [TU, TOLENTINO_Y_DEL_SOL, TOLENTINO_Y_LAS_CARRERAS, ...LAS_CARRERAS, px(2540, 810)],
  4: [TU, TOLENTINO_Y_DEL_SOL, TOLENTINO_Y_LAS_CARRERAS, ...LAS_CARRERAS.slice(0, 3)],
};

export function marcadorEnImagen(parqueo: Parqueo): PuntoEnImagen | undefined {
  return MARCADORES[parqueo.id];
}

export function rutaDemo(parqueo: Parqueo): readonly PuntoEnImagen[] | undefined {
  const recorrido = RECORRIDOS[parqueo.id];
  const marcador = marcadorEnImagen(parqueo);
  return recorrido && marcador ? [...recorrido, marcador] : undefined;
}

// Punto de la imagen que queda en medio de los marcadores
export const CENTRO_MARCADORES: PuntoEnImagen = { x: 0.6, y: 0.39 };
