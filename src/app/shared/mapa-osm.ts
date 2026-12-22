import * as L from 'leaflet';
import { environment } from '../../environments/environment';
import type { Coordenadas } from '../data/parqueos';
import type { Posicion } from '../services/ubicacion.service';
import {
  textoAltitud,
  textoCoordenada,
  textoPrecision,
  textoRumbo,
  textoVelocidad,
} from '../data/formato-ubicacion';

// Política de OpenStreetMap: la atribución siempre visible y un enlace para reportar errores
// del mapa (https://operations.osmfoundation.org/policies/tiles/)
export const ATRIBUCION_OSM =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>' +
  ' · <a href="https://www.openstreetmap.org/fixthemap">Reportar un error</a>';
// En los mapas quietos, que van dentro de algo que se toca para abrir el Mapa, un enlace
// quedaría dentro de otro. Ahí la atribución va como texto; los enlaces están en el Mapa
const ATRIBUCION_TEXTO = '&copy; OpenStreetMap contributors';
const ZOOM_MAXIMO = 19;

// Pin de Ionicons (location-sharp), dibujado aquí para que tome los colores de la app
const PIN =
  '<svg class="pin" viewBox="0 0 512 512" aria-hidden="true">' +
  '<circle cx="256" cy="192" r="72" />' +
  '<path d="M256 32C167.67 32 96 96.51 96 176c0 128 160 304 160 304s160-176 160-304c0-79.49-71.67-144-160-144m0 224a64 64 0 1 1 64-64 64.07 64.07 0 0 1-64 64" />' +
  '</svg>';

export function aLatLng({ lat, lng }: Coordenadas): L.LatLngTuple {
  return [lat, lng];
}

// Quieto: no se mueve ni se acerca, para los mini mapas que van dentro de una pantalla con scroll
export function crearMapa(contenedor: HTMLElement, { quieto = false } = {}): L.Map {
  const reducirMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mapa = L.map(contenedor, {
    // Los botones + y − quedarían debajo del encabezado; se acerca con los dedos o la rueda
    zoomControl: false,
    dragging: !quieto,
    touchZoom: !quieto,
    scrollWheelZoom: !quieto,
    doubleClickZoom: !quieto,
    boxZoom: !quieto,
    keyboard: !quieto,
    maxZoom: ZOOM_MAXIMO,
    fadeAnimation: !reducirMovimiento,
    zoomAnimation: !reducirMovimiento,
  });
  L.tileLayer(environment.mosaicosMapa, {
    maxZoom: ZOOM_MAXIMO,
    attribution: quieto ? ATRIBUCION_TEXTO : ATRIBUCION_OSM,
  }).addTo(mapa);
  if (quieto) {
    mapa.attributionControl.setPrefix(false);
  }
  return mapa;
}

// El nombre va como texto, no como HTML
export function iconoParqueo(
  nombre: string,
  { etiqueta = false, elegido = false } = {},
): L.DivIcon {
  const contenido = document.createElement('span');
  contenido.innerHTML = '<span class="halo" aria-hidden="true"></span>' + PIN;
  if (etiqueta) {
    const texto = document.createElement('span');
    texto.className = 'etiqueta';
    texto.setAttribute('aria-hidden', 'true');
    texto.textContent = nombre;
    contenido.append(texto);
  }
  return L.divIcon({
    html: contenido,
    className: elegido ? 'marcador-parqueo elegido' : 'marcador-parqueo',
    iconSize: [32, 32],
    // La punta del pin queda sobre la coordenada
    iconAnchor: [16, 30],
  });
}

// Punto azul con el círculo de precisión: estás en algún lugar dentro de ese círculo. Si el
// teléfono sabe el rumbo, una flecha sobre el punto lo muestra
export class TuUbicacionEnMapa {
  private readonly circulo = L.circle([0, 0], {
    radius: 1,
    className: 'circulo-precision',
    interactive: false,
  });
  private readonly punto: L.Marker;
  private posicion: Posicion | null = null;
  private enVivo = true;

  constructor(
    private readonly mapa: L.Map,
    private readonly opcionesPopup?: () => L.PopupOptions,
  ) {
    const interactivo = Boolean(opcionesPopup);
    this.punto = L.marker([0, 0], {
      icon: L.divIcon({
        className: interactivo ? 'punto-usuario interactivo' : 'punto-usuario',
        html: '<span class="rumbo" hidden></span>',
        iconSize: interactivo ? [44, 44] : [18, 18],
        popupAnchor: [0, -10],
      }),
      interactive: interactivo,
      keyboard: interactivo,
      title: interactivo ? 'Ver datos de tu ubicación' : '',
      zIndexOffset: 1000,
    });
    if (opcionesPopup) {
      this.punto.on('click', () => {
        const popup = this.punto.getPopup();
        if (popup) Object.assign(popup.options, opcionesPopup());
      });
      this.punto.bindPopup(() => this.contenidoPopup(), {
        className: 'popup-ubicacion',
        maxWidth: 256,
        minWidth: 190,
        ...opcionesPopup(),
      });
      this.punto.on('popupopen', () => {
        const cerrar = this.punto
          .getPopup()
          ?.getElement()
          ?.querySelector('.leaflet-popup-close-button');
        cerrar?.setAttribute('aria-label', 'Cerrar datos de ubicación');
        cerrar?.setAttribute('title', 'Cerrar');
      });
    }
  }

  mostrar(posicion: Posicion | null, enVivo = true) {
    this.posicion = posicion;
    this.enVivo = enVivo;
    if (!posicion) {
      this.punto.closePopup();
      this.circulo.remove();
      this.punto.remove();
      return;
    }
    const centro = aLatLng(posicion.coordenadas);
    this.circulo.setLatLng(centro).setRadius(posicion.precision).addTo(this.mapa);
    this.punto.setLatLng(centro).addTo(this.mapa);
    if (this.opcionesPopup) {
      this.punto.getElement()?.setAttribute('aria-label', 'Ver datos de tu ubicación');
      if (this.punto.isPopupOpen()) this.punto.setPopupContent(this.contenidoPopup());
    }

    // En el navegador, algunos dan NaN en vez de null cuando no hay rumbo
    const flecha = this.punto.getElement()?.querySelector<HTMLElement>('.rumbo');
    if (flecha) {
      const rumbo = Number.isFinite(posicion.rumbo) ? posicion.rumbo : null;
      flecha.hidden = rumbo === null;
      flecha.style.transform = `rotate(${rumbo ?? 0}deg)`;
    }
  }

  private contenidoPopup(): HTMLElement {
    const contenido = document.createElement('section');
    const posicion = this.posicion;
    if (!posicion) return contenido;
    const actual = this.enVivo && Date.now() - posicion.hora <= 10_000;
    const titulo = document.createElement('h3');
    titulo.textContent = actual ? 'Tu ubicación' : 'Última ubicación';
    const precision = document.createElement('p');
    precision.className = 'popup-precision';
    precision.textContent = `Precisión ${textoPrecision(posicion.precision)}`;
    contenido.append(titulo, precision);

    const datos = document.createElement('dl');
    const filas: [string, string][] = [
      ['Latitud', textoCoordenada(posicion.coordenadas.lat, 'lat')],
      ['Longitud', textoCoordenada(posicion.coordenadas.lng, 'lng')],
      [
        'Altitud',
        posicion.altitud !== null && Number.isFinite(posicion.altitud)
          ? textoAltitud(posicion.altitud)
          : 'Sin datos',
      ],
      [
        'Velocidad',
        posicion.velocidad !== null &&
        Number.isFinite(posicion.velocidad) &&
        posicion.velocidad >= 0
          ? textoVelocidad(posicion.velocidad)
          : 'Sin datos',
      ],
      [
        'Rumbo',
        posicion.rumbo !== null && Number.isFinite(posicion.rumbo)
          ? textoRumbo(posicion.rumbo)
          : 'Sin datos',
      ],
    ];
    for (const [nombre, valor] of filas) {
      const fila = document.createElement('div');
      const etiqueta = document.createElement('dt');
      const dato = document.createElement('dd');
      etiqueta.textContent = nombre;
      dato.textContent = valor;
      fila.append(etiqueta, dato);
      datos.append(fila);
    }
    contenido.append(datos);
    return contenido;
  }
}

// Camino hasta el parqueo: la ruta por calles (roja, con un borde blanco debajo para que se vea
// sobre cualquier calle) o, si no se pudo cargar, una línea recta punteada
export class CaminoEnMapa {
  private readonly ruta = L.layerGroup([
    L.polyline([], { className: 'ruta-borde', interactive: false }),
    L.polyline([], { className: 'ruta', interactive: false }),
  ]);
  private readonly recta = L.polyline([], { className: 'linea-recta', interactive: false });

  constructor(private readonly mapa: L.Map) {}

  mostrar(camino: Coordenadas[] | null, recta: [Coordenadas, Coordenadas] | null) {
    this.ruta.remove();
    this.recta.remove();
    if (camino?.length) {
      for (const linea of this.ruta.getLayers() as L.Polyline[]) {
        linea.setLatLngs(camino.map(aLatLng));
      }
      this.ruta.addTo(this.mapa);
    } else if (recta) {
      this.recta.setLatLngs(recta.map(aLatLng)).addTo(this.mapa);
    }
  }
}
