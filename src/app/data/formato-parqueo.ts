import { Parqueo, abreTodoElDia, estaAbierto } from './parqueos';

export interface EstadoHorario {
  abierto: boolean;
  detalle: string;
}

// 7 → "7:00 a. m.", 22 → "10:00 p. m.", 0 y 24 → "12:00 a. m."
export function textoHora(hora: number): string {
  const enDia = hora % 24;
  const enDoce = enDia % 12 || 12;
  return `${enDoce}:00 ${enDia < 12 ? 'a. m.' : 'p. m.'}`;
}

export function estadoHorario(parqueo: Parqueo, fecha = new Date()): EstadoHorario {
  if (abreTodoElDia(parqueo)) {
    return { abierto: true, detalle: 'las 24 horas' };
  }
  if (estaAbierto(parqueo, fecha)) {
    return { abierto: true, detalle: `hasta las ${textoHora(parqueo.cierra)}` };
  }
  return { abierto: false, detalle: `hasta las ${textoHora(parqueo.abre)}` };
}

export function textoHorarioSemana(parqueo: Parqueo): string {
  return abreTodoElDia(parqueo)
    ? 'Todos los días, 24 horas'
    : `Todos los días, de ${textoHora(parqueo.abre)} a ${textoHora(parqueo.cierra)}`;
}

export function textoPrecio(parqueo: Parqueo): string {
  return `RD$ ${parqueo.precioHora}`;
}

export function textoDistancia(parqueo: Parqueo): string {
  return `${parqueo.distanciaKm.toFixed(1)} km`;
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
