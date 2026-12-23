import { distanciaMetros } from './geo';
import { Coordenadas, Parqueo, abreTodoElDia, estaAbierto } from './parqueos';

export interface EstadoHorario {
  abierto: boolean;
  detalle: string;
}

// 7 → "7:00 a. m.", 22 → "10:00 p. m.", 0 y 24 → "12:00 a. m."; (9, 42) → "9:42 a. m."
export function textoHora(hora: number, minutos = 0): string {
  const enDia = hora % 24;
  const enDoce = enDia % 12 || 12;
  return `${enDoce}:${String(minutos).padStart(2, '0')} ${enDia < 12 ? 'a. m.' : 'p. m.'}`;
}

export function estadoHorario(parqueo: Parqueo, fecha = new Date()): EstadoHorario {
  const esDomingo = fecha.getDay() === 0;

  const abre = esDomingo && parqueo.abreDomingo !== undefined ? parqueo.abreDomingo : parqueo.abre;

  const cierra =
    esDomingo && parqueo.cierraDomingo !== undefined ? parqueo.cierraDomingo : parqueo.cierra;

  if (abre === 0 && cierra === 24) {
    return { abierto: true, detalle: 'las 24 horas' };
  }

  if (estaAbierto(parqueo, fecha)) {
    return { abierto: true, detalle: `hasta las ${textoHora(cierra)}` };
  }

  return { abierto: false, detalle: `hasta las ${textoHora(abre)}` };
}

export function textoHorarioSemana(parqueo: Parqueo): string {
  if (abreTodoElDia(parqueo) && parqueo.abreDomingo === undefined) {
    return 'Todos los días, 24 horas';
  }

  const horarioNormal = abreTodoElDia(parqueo)
    ? '24 horas'
    : `de ${textoHora(parqueo.abre)} a ${textoHora(parqueo.cierra)}`;

  if (parqueo.abreDomingo !== undefined && parqueo.cierraDomingo !== undefined) {
    return `Lunes a sábado, ${horarioNormal}; domingo, de ${textoHora(parqueo.abreDomingo)} a ${textoHora(parqueo.cierraDomingo)}`;
  }

  return `Todos los días, ${horarioNormal}`;
}

export function textoPrecio(parqueo: Parqueo): string {
  return `RD$ ${parqueo.precioHora}`;
}

// 320 → "320 m"; 1250 → "1.3 km". Cerca de ti, redondear a 10 m es suficiente
export function textoDistanciaMetros(metros: number): string {
  if (metros < 1000) {
    return `${Math.max(10, Math.round(metros / 10) * 10)} m`;
  }
  return `${(metros / 1000).toFixed(1)} km`;
}

// Sin ubicación no hay distancia: devuelve null en vez de inventar una
export function textoDistanciaA(
  parqueo: Parqueo,
  desde: Coordenadas | null | undefined,
): string | null {
  return desde ? textoDistanciaMetros(distanciaMetros(desde, parqueo.coordenadas)) : null;
}

// Cerca se cuenta en metros, redondeados como se diría en la calle; desde 1 km, en kilómetros
export function textoMetros(metros: number): string {
  const redondo = metros < 100 ? Math.round(metros) : Math.round(metros / 10) * 10;
  return redondo < 1000 ? `${redondo} m` : `${(metros / 1000).toFixed(1)} km`;
}

export function textoHace(minutos: number): string {
  if (minutos < 1) {
    return 'Ahora mismo';
  }
  if (minutos < 60) {
    return `Hace ${minutos} min`;
  }
  const horas = Math.floor(minutos / 60);
  return horas === 1 ? 'Hace 1 hora' : `Hace ${horas} horas`;
}

// Tiempo de manejo: en minutos, nunca menos de 1; desde una hora, "1 h 5 min"
export function textoMinutos(segundos: number): string {
  const minutos = Math.max(1, Math.round(segundos / 60));
  if (minutos < 60) {
    return `${minutos} min`;
  }
  const resto = minutos % 60;
  return resto ? `${Math.floor(minutos / 60)} h ${resto} min` : `${minutos / 60} h`;
}
