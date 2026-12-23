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
  soloClientes: boolean;
  distanciaKm?: number;
  radio: number;
  precioHora: number;
  abre: number;
  cierra: number;
  abreDomingo?: number;
  cierraDomingo?: number;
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
    soloClientes: false,
    radio: 50,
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
    soloClientes: false,
    radio: 50,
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
    soloClientes: false,
    radio: 50,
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
    soloClientes: false,
    radio: 50,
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
    soloClientes: false,
    radio: 50,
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
    {
    id: 6,
    nombre: 'Parque Centro',
    tipo: 'Público',
    soloClientes: false,
    radio: 50,
    precioHora: 100,
    abre: 0,
    cierra: 24,
    disponibilidad: { estado: 'confirmada', libres: 12, haceMin: 10 },
    capacidad: 40,
    direccion: 'Calle del Sol, Los Pepines · Santiago',
    coordenadas: { lat: 19.45003, lng: -70.69638 },
    entrada: 'Por la calle del Sol',
    vehiculos: 'Carros y motores',
    pago: 'Efectivo o tarjeta',
    telefono: '809-555-0142',
  },
  {
    id: 7,
    nombre: 'Parque Calle del Sol',
    tipo: 'Privado',
    soloClientes: false,
    radio: 50,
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
    id: 8,
    nombre: 'Parque Monumento',
    tipo: 'Público',
    soloClientes: false,
    radio: 100,
    precioHora: 50,
    abre: 6,
    cierra: 23,
    disponibilidad: { estado: 'confirmada', libres: 35, haceMin: 25 },
    capacidad: 85,
    direccion: 'Calle Daniel Espinal, La Trinitaria · Santiago',
    coordenadas: { lat: 19.45201, lng: -70.69370 },
    entrada: 'Por la calle Daniel Espinal',
    vehiculos: 'Carros y motores',
    pago: 'Solo efectivo',
    telefono: '809-555-0144',
  },
  {
    id: 9,
    nombre: 'Parque Las Carreras',
    tipo: 'Público',
    soloClientes: false,
    radio: 50,
    precioHora: 60,
    abre: 7,
    cierra: 17,
    disponibilidad: { estado: 'sin_confirmar' },
    capacidad: 50,
    direccion: 'Avenida Las Carreras, La Trinitaria · Santiago',
    coordenadas: { lat: 19.45239, lng: -70.69495 },
    entrada: 'Por la avenida Las Carreras',
    vehiculos: 'Carros y motores',
    pago: 'Efectivo o tarjeta',
    telefono: '809-555-0145',
  },
  {
    id: 10,
    nombre: 'Parque Los Jardines',
    tipo: 'Privado',
    soloClientes: false,
    radio: 60,
    precioHora: 100,
    abre: 0,
    cierra: 24,
    disponibilidad: { estado: 'confirmada', libres: 18, haceMin: 5 },
    capacidad: 50,
    direccion: 'Avenida 27 de Febrero, Los Jardines · Santiago',
    coordenadas: { lat: 19.45917, lng: -70.69440 },
    entrada: 'Por la calle Onésimo Jiménez',
    vehiculos: 'Solo carros',
    pago: 'Efectivo o tarjeta',
    telefono: '809-555-0146',
  },
  {
    id: 11,
    nombre: 'Parque Calle Cuba',
    tipo: 'Público',
    soloClientes: false,
    radio: 50,
    precioHora: 50,
    abre: 6,
    cierra: 20,
    disponibilidad: { estado: 'confirmada', libres: 0, haceMin: 15 },
    capacidad: 45,
    direccion: 'Calle Cuba, Parte Alta · Santiago',
    coordenadas: { lat: 19.45174, lng: -70.69954 },
    entrada: 'Por la calle Cuba',
    vehiculos: 'Carros y motores',
    pago: 'Solo efectivo',
    telefono: '809-555-0147',
  },
  {
    id: 12,
    nombre: 'Parque Circunvalación',
    tipo: 'Público',
    soloClientes: false,
    radio: 50,
    precioHora: 55,
    abre: 8,
    cierra: 18,
    disponibilidad: { estado: 'sin_confirmar' },
    capacidad: 25,
    direccion: 'Avenida Circunvalación, Urbanización Fernández · Santiago',
    coordenadas: { lat: 19.43079, lng: -70.69092 },
    entrada: 'Por la avenida Circunvalación',
    vehiculos: 'Carros y motores',
    pago: 'Efectivo o tarjeta',
    telefono: '809-555-0148',
  },
  {
    id: 13,
    nombre: 'Parque Sabana Larga',
    tipo: 'Privado',
    soloClientes: false,
    radio: 50,
    precioHora: 90,
    abre: 8,
    cierra: 22,
    disponibilidad: { estado: 'sin_confirmar' },
    capacidad: 40,
    direccion: 'Calle Sabana Larga, Ensanche Julia · Santiago',
    coordenadas: { lat: 19.45579, lng: -70.69868 },
    entrada: 'Por la calle Sabana Larga',
    vehiculos: 'Solo carros',
    pago: 'Efectivo o tarjeta',
    telefono: '809-555-0149',
  },
  {
    id: 14,
    nombre: 'Parque Imbert',
    tipo: 'Privado',
    soloClientes: false,
    radio: 50,
    precioHora: 70,
    abre: 7,
    cierra: 21,
    disponibilidad: { estado: 'confirmada', libres: 4, haceMin: 30 },
    capacidad: 10,
    direccion: 'Avenida Imbert, Ensanche Bermúdez · Santiago',
    coordenadas: { lat: 19.47756, lng: -70.72244 },
    entrada: 'Por la avenida Imbert',
    vehiculos: 'Carros y motores',
    pago: 'Solo efectivo',
    telefono: '809-555-0150',
  },
  {
    id: 15,
    nombre: 'Parque Jardín Plaza',
    tipo: 'Privado',
    soloClientes: false,
    radio: 70,
    precioHora: 80,
    abre: 9,
    cierra: 21,
    disponibilidad: { estado: 'sin_confirmar' },
    capacidad: 90,
    direccion: 'Avenida Padre Ramón Dubert, Los Jardines · Santiago',
    coordenadas: { lat: 19.46119, lng: -70.68797 },
    entrada: 'Por la avenida Padre Ramón Dubert',
    vehiculos: 'Carros y motores',
    pago: 'Efectivo o tarjeta',
    telefono: '809-555-0151',
  },
  {
    id: 16,
    nombre: 'Parque Hodelpa Centro Plaza',
    tipo: 'Privado',
    soloClientes: true,
    radio: 50,
    precioHora: 0,
    abre: 0,
    cierra: 24,
    disponibilidad: { estado: 'sin_confirmar' },
    capacidad: 20,
    direccion: 'Calle General Cabrera, Los Pepines · Santiago',
    coordenadas: { lat: 19.45016, lng: -70.70232 },
    entrada: 'Por la calle General Cabrera',
    vehiculos: 'Solo carros',
    pago: 'Gratis para clientes',
    telefono: '809-581-7000',
  },
  {
    id: 17,
    nombre: 'Parque Supermercado Nacional',
    tipo: 'Privado',
    soloClientes: true,
    radio: 120,
    precioHora: 0,
    abre: 7,
    cierra: 22,
    abreDomingo: 8,
    cierraDomingo: 21,
    disponibilidad: { estado: 'confirmada', libres: 64, haceMin: 20 },
    capacidad: 120,
    direccion: 'Avenida Salvador Estrella Sadhalá esquina 27 de Febrero · Santiago',
    coordenadas: { lat: 19.46147, lng: -70.68569 },
    entrada: 'Por la avenida Salvador Estrella Sadhalá',
    vehiculos: 'Carros y motores',
    pago: 'Gratis para clientes',
    telefono: '809-555-0152',
  },
  {
    id: 18,
    nombre: 'Parque Domyn Mall',
    tipo: 'Privado',
    soloClientes: true,
    radio: 120,
    precioHora: 0,
    abre: 10,
    cierra: 22,
    disponibilidad: { estado: 'sin_confirmar' },
    capacidad: 95,
    direccion: 'Calle 13, El Embrujo II · Santiago',
    coordenadas: { lat: 19.44543, lng: -70.67089 },
    entrada: 'Por la calle 13',
    vehiculos: 'Carros y motores',
    pago: 'Gratis para clientes',
    telefono: '809-555-0153',
  },
  {
    id: 19,
    nombre: 'Parque Multicentro La Sirena',
    tipo: 'Privado',
    soloClientes: true,
    radio: 130,
    precioHora: 0,
    abre: 8,
    cierra: 21,
    disponibilidad: { estado: 'sin_confirmar' },
    capacidad: 220,
    direccion: 'Autopista Duarte, El Embrujo II · Santiago',
    coordenadas: { lat: 19.44438, lng: -70.67046 },
    entrada: 'Por la autopista Duarte',
    vehiculos: 'Carros y motores',
    pago: 'Gratis para clientes',
    telefono: '809-555-0154',
  },
  {
    id: 20,
    nombre: 'Parque Plaza El Paseo',
    tipo: 'Privado',
    soloClientes: true,
    radio: 150,
    precioHora: 0,
    abre: 8,
    cierra: 20,
    disponibilidad: { estado: 'confirmada', libres: 37, haceMin: 75 },
    capacidad: 200,
    direccion: 'Calle A, Reparto Universitario · Santiago',
    coordenadas: { lat: 19.45763, lng: -70.67611 },
    entrada: 'Por la calle A',
    vehiculos: 'Carros y motores',
    pago: 'Gratis para clientes',
    telefono: '809-555-0155',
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
  const esDomingo = fecha.getDay() === 0;

  const abre =
    esDomingo && parqueo.abreDomingo !== undefined
      ? parqueo.abreDomingo
      : parqueo.abre;

  const cierra =
    esDomingo && parqueo.cierraDomingo !== undefined
      ? parqueo.cierraDomingo
      : parqueo.cierra;

  return hora >= abre && hora < cierra;
}

export function cumpleFiltros(parqueo: Parqueo, filtros: Filtros, fecha = new Date()): boolean {
  return (
    (filtros.tipo === 'todos' || parqueo.tipo === filtros.tipo) &&
    (!filtros.soloAbiertos || estaAbierto(parqueo, fecha)) &&
    (!filtros.soloConfirmados || parqueo.disponibilidad.estado === 'confirmada')
  );
}
