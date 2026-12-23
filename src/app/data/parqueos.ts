import { distanciaMetros } from './geo';

export interface Coordenadas {
  lat: number;
  lng: number;
}

// Los espacios libres solo se conocen cuando alguien confirmó la disponibilidad
export type Disponibilidad =
  { estado: 'confirmada'; libres: number; haceMin: number } | { estado: 'sin_confirmar' };

export interface Parqueo {
  id: number;
  nombre: string;
  tipo: 'Público' | 'Privado';
  // Ya no se usa: la distancia se calcula desde la ubicación del usuario (Parte 3 lo quita)
  distanciaKm: number;
  precioHora: number; // en pesos dominicanos
  abre: number; // hora en formato 24 h; abre 0 y cierra 24 es abierto las 24 horas
  cierra: number;
  disponibilidad: Disponibilidad;
  capacidad: number;
  direccion: string;
  coordenadas: Coordenadas;
  entrada: string;
  vehiculos: string;
  pago: string;
  telefono: string;
}

export interface Filtros {
  tipo: 'todos' | Parqueo['tipo'];
  soloAbiertos: boolean;
  soloConfirmados: boolean;
}

export const SIN_FILTROS: Filtros = { tipo: 'todos', soloAbiertos: false, soloConfirmados: false };

export function hayFiltros(filtros: Filtros): boolean {
  return filtros.tipo !== 'todos' || filtros.soloAbiertos || filtros.soloConfirmados;
}

// Une lo que fija un atajo de Inicio (Públicos, Abiertos ahora…) con lo que se elige en la
// hoja de filtros. Lo del atajo siempre manda, por eso la hoja no lo vuelve a ofrecer
export function combinarFiltros(fijos: Filtros, elegidos: Filtros): Filtros {
  return {
    tipo: fijos.tipo !== 'todos' ? fijos.tipo : elegidos.tipo,
    soloAbiertos: fijos.soloAbiertos || elegidos.soloAbiertos,
    soloConfirmados: fijos.soloConfirmados || elegidos.soloConfirmados,
  };
}

// Datos de demostración: las calles y coordenadas son reales (OpenStreetMap), pero los
// parqueos, precios y teléfonos no. Los teléfonos 555-01xx están reservados para ejemplos
export const PARQUEOS: Parqueo[] = [
  {
    id: 1,
    nombre: 'Parqueo Centro',
    tipo: 'Público',
    distanciaKm: 0.5,
    precioHora: 100,
    abre: 0,
    cierra: 24,
    disponibilidad: { estado: 'confirmada', libres: 12, haceMin: 10 },
    capacidad: 80,
    direccion: 'Calle del Sol, Los Pepines · Santiago',
    coordenadas: { lat: 19.45003, lng: -70.69638 },
    entrada: 'Por la calle del Sol',
    vehiculos: 'Carros y motores',
    pago: 'Efectivo o tarjeta',
    telefono: '809-555-0142',
  },
  {
    id: 2,
    nombre: 'Parqueo Calle del Sol',
    tipo: 'Privado',
    distanciaKm: 0.8,
    precioHora: 75,
    abre: 7,
    cierra: 22,
    disponibilidad: { estado: 'sin_confirmar' },
    capacidad: 40,
    direccion: 'Calle del Sol, La Zurza · Santiago',
    coordenadas: { lat: 19.44985, lng: -70.69476 },
    entrada: 'Por la calle del Sol',
    vehiculos: 'Solo carros',
    pago: 'Solo efectivo',
    telefono: '809-555-0143',
  },
  {
    id: 3,
    nombre: 'Parqueo Monumento',
    tipo: 'Público',
    distanciaKm: 1.2,
    precioHora: 50,
    abre: 6,
    cierra: 23,
    disponibilidad: { estado: 'confirmada', libres: 35, haceMin: 25 },
    capacidad: 120,
    direccion: 'Calle Daniel Espinal, La Trinitaria · Santiago',
    coordenadas: { lat: 19.45201, lng: -70.6937 },
    entrada: 'Por la calle Daniel Espinal',
    vehiculos: 'Carros y motores',
    pago: 'Solo efectivo',
    telefono: '809-555-0144',
  },
  {
    id: 4,
    nombre: 'Parqueo Las Carreras',
    tipo: 'Público',
    distanciaKm: 1.6,
    precioHora: 60,
    abre: 7,
    cierra: 17,
    disponibilidad: { estado: 'sin_confirmar' },
    capacidad: 60,
    direccion: 'Avenida Las Carreras, La Trinitaria · Santiago',
    coordenadas: { lat: 19.45239, lng: -70.69495 },
    entrada: 'Por la avenida Las Carreras',
    vehiculos: 'Carros y motores',
    pago: 'Efectivo o tarjeta',
    telefono: '809-555-0145',
  },
  {
    id: 5,
    nombre: 'Parqueo Los Jardines',
    tipo: 'Privado',
    distanciaKm: 2.1,
    precioHora: 120,
    abre: 0,
    cierra: 24,
    disponibilidad: { estado: 'confirmada', libres: 48, haceMin: 5 },
    capacidad: 150,
    direccion: 'Avenida 27 de Febrero, Los Jardines · Santiago',
    coordenadas: { lat: 19.45917, lng: -70.6944 },
    entrada: 'Por la calle Onésimo Jiménez',
    vehiculos: 'Solo carros',
    pago: 'Efectivo o tarjeta',
    telefono: '809-555-0146',
  },
];

// Favoritos de demostración para la primera vez que se abre la app
export const FAVORITOS_INICIALES: readonly number[] = [1, 2, 3];

// Quita tildes y mayúsculas para que "publico" encuentre "Público"
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function coincideBusqueda(parqueo: Parqueo, texto: string): boolean {
  const palabras =
    normalizar(texto)
      .replace(/\b(parqueo|publico|privado)s\b/g, '$1')
      .match(/[\p{L}\p{N}]+/gu) ?? [];
  const datos = normalizar(`${parqueo.nombre} ${parqueo.tipo} ${parqueo.direccion}`);
  return palabras.every((palabra) => datos.includes(palabra));
}

// Acepta el id como texto porque así llega desde la ruta (/parqueo/:id)
export function buscarParqueo(id: number | string | null | undefined): Parqueo | undefined {
  return PARQUEOS.find((p) => p.id === Number(id));
}

// Con ubicación, el más cercano va primero. Sin ella no se puede ordenar y la lista queda igual
export function ordenarPorDistancia(lista: Parqueo[], desde?: Coordenadas | null): Parqueo[] {
  if (!desde) {
    return [...lista];
  }
  return lista
    .map((parqueo) => ({ parqueo, metros: distanciaMetros(desde, parqueo.coordenadas) }))
    .sort((a, b) => a.metros - b.metros)
    .map(({ parqueo }) => parqueo);
}

export function abreTodoElDia(parqueo: Parqueo): boolean {
  return parqueo.abre === 0 && parqueo.cierra === 24;
}

export function estaAbierto(parqueo: Parqueo, fecha = new Date()): boolean {
  const hora = fecha.getHours() + fecha.getMinutes() / 60;
  return hora >= parqueo.abre && hora < parqueo.cierra;
}

export function cumpleFiltros(parqueo: Parqueo, filtros: Filtros, fecha = new Date()): boolean {
  return (
    (filtros.tipo === 'todos' || parqueo.tipo === filtros.tipo) &&
    (!filtros.soloAbiertos || estaAbierto(parqueo, fecha)) &&
    (!filtros.soloConfirmados || parqueo.disponibilidad.estado === 'confirmada')
  );
}
