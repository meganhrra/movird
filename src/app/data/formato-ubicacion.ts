import type { EstadoUbicacion } from '../services/ubicacion.service';
import type { Coordenadas } from './parqueos';

// 19.45003 → "19.45003° N"; -70.69638 → "70.69638° O"
export function textoCoordenada(valor: number, eje: keyof Coordenadas): string {
  const letra = eje === 'lat' ? (valor >= 0 ? 'N' : 'S') : valor >= 0 ? 'E' : 'O';
  return `${Math.abs(valor).toFixed(5)}° ${letra}`;
}

// "±12 m"
export function textoPrecision(metros: number): string {
  return `±${Math.round(metros)} m`;
}

// La precisión dicha en palabras: "Estás en algún punto dentro de 12 m"
export function textoPrecisionEnPalabras(metros: number): string {
  return `Estás en algún punto dentro de ${Math.max(1, Math.round(metros))} m`;
}

// "hace 3 s", "hace 2 min"
export function textoHaceTiempo(hora: number, ahora: number): string {
  const segundos = Math.max(0, Math.round((ahora - hora) / 1000));
  if (segundos < 60) {
    return `hace ${segundos} s`;
  }
  return `hace ${Math.floor(segundos / 60)} min`;
}

export function textoAltitud(metros: number): string {
  return `${Math.round(metros)} m`;
}

// El GPS da la velocidad en m/s; en la calle se entiende mejor en km/h
export function textoVelocidad(metrosPorSegundo: number): string {
  return `${Math.round(metrosPorSegundo * 3.6)} km/h`;
}

const PUNTOS_CARDINALES = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];

// 45 → "45° NE"
export function textoRumbo(grados: number): string {
  const normalizado = ((grados % 360) + 360) % 360;
  const punto = PUNTOS_CARDINALES[Math.round(normalizado / 45) % 8];
  return `${Math.round(normalizado)}° ${punto}`;
}

// El texto de la píldora de estado: "En vivo · hace 3 s", "Precisión baja" o "Buscando…"
export function textoEstadoUbicacion(
  estado: EstadoUbicacion,
  precisionBaja: boolean,
  hora: number | null,
  ahora: number,
): string {
  if (estado === 'buscando') {
    return 'Buscando…';
  }
  if (hora === null) {
    return '';
  }
  return precisionBaja ? 'Precisión baja' : `En vivo · ${textoHaceTiempo(hora, ahora)}`;
}
