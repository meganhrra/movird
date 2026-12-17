import { Coordenadas } from './parqueos';

// Radio medio de la Tierra
const RADIO_TIERRA_M = 6_371_000;

function aRadianes(grados: number): number {
  return (grados * Math.PI) / 180;
}

// Fórmula de Haversine: distancia en línea recta sobre la superficie de la Tierra
export function distanciaMetros(a: Coordenadas, b: Coordenadas): number {
  const dLat = aRadianes(b.lat - a.lat);
  const dLng = aRadianes(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(aRadianes(a.lat)) * Math.cos(aRadianes(b.lat)) * Math.sin(dLng / 2) ** 2;
  // Por redondeo, h puede pasar un poco de 1 y asin() daría NaN
  return 2 * RADIO_TIERRA_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function dentroDelRadio(
  punto: Coordenadas,
  centro: Coordenadas,
  radioMetros: number,
): boolean {
  return distanciaMetros(punto, centro) <= radioMetros;
}
