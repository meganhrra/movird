import * as L from 'leaflet';

import { posicionDePrueba } from '../testing/ubicacion-falsa';
import { CaminoEnMapa, TuUbicacionEnMapa, crearMapa, iconoParqueo } from './mapa-osm';

const centro = { lat: 19.45003, lng: -70.69638 };

function contenedor(): HTMLElement {
  const div = document.createElement('div');
  document.body.append(div);
  return div;
}

function capas<T>(mapa: L.Map, tipo: new (...args: never[]) => T): T[] {
  const lista: T[] = [];
  mapa.eachLayer((capa) => {
    if (capa instanceof tipo) {
      lista.push(capa);
    }
  });
  return lista;
}

describe('crearMapa', () => {
  let mapa: L.Map;

  afterEach(() => mapa.remove());

  it('usa los mosaicos de OpenStreetMap y muestra su atribución', () => {
    const div = contenedor();
    mapa = crearMapa(div).setView([centro.lat, centro.lng], 16);

    const [mosaicos] = capas(mapa, L.TileLayer);
    expect(mosaicos.getTileUrl({ x: 1, y: 2, z: 16 } as L.Coords)).toBe(
      'https://tile.openstreetmap.org/16/1/2.png',
    );
    const enlace = div.querySelector<HTMLAnchorElement>(
      '.leaflet-control-attribution a[href*="openstreetmap.org/copyright"]',
    );
    expect(enlace?.textContent).toBe('OpenStreetMap contributors');
  });

  it('tiene un enlace para reportar errores del mapa', () => {
    const div = contenedor();
    mapa = crearMapa(div).setView([centro.lat, centro.lng], 16);

    const reportar = div.querySelector<HTMLAnchorElement>(
      '.leaflet-control-attribution a[href="https://www.openstreetmap.org/fixthemap"]',
    );
    expect(reportar?.textContent).toBe('Reportar un error');
  });

  it('el mapa normal se mueve y se acerca', () => {
    mapa = crearMapa(contenedor());

    expect(mapa.dragging.enabled()).toBe(true);
    expect(mapa.touchZoom.enabled()).toBe(true);
  });

  it('el mapa quieto no se mueve ni se acerca y su atribución va sin enlaces', () => {
    const div = contenedor();
    mapa = crearMapa(div, { quieto: true }).setView([centro.lat, centro.lng], 16);

    expect(mapa.dragging.enabled()).toBe(false);
    expect(mapa.touchZoom.enabled()).toBe(false);
    expect(mapa.scrollWheelZoom.enabled()).toBe(false);
    const atribucion = div.querySelector('.leaflet-control-attribution');
    expect(atribucion?.textContent).toBe('© OpenStreetMap contributors');
    expect(atribucion?.querySelector('a')).toBeNull();
  });
});

describe('iconoParqueo', () => {
  function html(icono: L.DivIcon): HTMLElement {
    return icono.createIcon();
  }

  it('sin etiqueta solo muestra el pin', () => {
    const elemento = html(iconoParqueo('Parqueo Centro'));

    expect(elemento.querySelector('.pin')).not.toBeNull();
    expect(elemento.querySelector('.etiqueta')).toBeNull();
  });

  it('la etiqueta muestra el nombre como texto', () => {
    const elemento = html(iconoParqueo('Parqueo <b>Centro</b>', { etiqueta: true }));

    expect(elemento.querySelector('.etiqueta')?.textContent).toBe('Parqueo <b>Centro</b>');
    expect(elemento.querySelector('b')).toBeNull();
  });

  it('marca el parqueo elegido', () => {
    expect(html(iconoParqueo('Parqueo Centro', { elegido: true })).classList).toContain('elegido');
    expect(html(iconoParqueo('Parqueo Centro')).classList).not.toContain('elegido');
  });
});

describe('TuUbicacionEnMapa', () => {
  let mapa: L.Map;
  let tu: TuUbicacionEnMapa;

  beforeEach(() => {
    mapa = crearMapa(contenedor()).setView([centro.lat, centro.lng], 16);
    tu = new TuUbicacionEnMapa(mapa);
  });

  afterEach(() => mapa.remove());

  const flecha = () => mapa.getContainer().querySelector<HTMLElement>('.punto-usuario .rumbo')!;

  it('muestra el punto y un círculo del tamaño de la precisión', () => {
    tu.mostrar(posicionDePrueba(centro, 25));

    const [circulo] = capas(mapa, L.Circle);
    expect(circulo.getRadius()).toBe(25);
    expect(circulo.getLatLng()).toEqual(L.latLng(centro.lat, centro.lng));
    expect(capas(mapa, L.Marker)).toHaveLength(1);
  });

  it('se mueve con la posición nueva', () => {
    tu.mostrar(posicionDePrueba(centro, 25));
    tu.mostrar(posicionDePrueba({ lat: 19.452, lng: -70.6937 }, 10));

    const [circulo] = capas(mapa, L.Circle);
    expect(capas(mapa, L.Circle)).toHaveLength(1);
    expect(circulo.getRadius()).toBe(10);
    expect(capas(mapa, L.Marker)[0].getLatLng()).toEqual(L.latLng(19.452, -70.6937));
  });

  it('con rumbo, la flecha apunta hacia ese lado', () => {
    tu.mostrar({ ...posicionDePrueba(centro, 10), rumbo: 90 });

    expect(flecha().hidden).toBe(false);
    expect(flecha().style.transform).toBe('rotate(90deg)');
  });

  it('sin rumbo esconde la flecha', () => {
    tu.mostrar({ ...posicionDePrueba(centro, 10), rumbo: 90 });
    tu.mostrar(posicionDePrueba(centro, 10));

    expect(flecha().hidden).toBe(true);
  });

  it('un rumbo NaN cuenta como sin rumbo', () => {
    tu.mostrar({ ...posicionDePrueba(centro, 10), rumbo: NaN });

    expect(flecha().hidden).toBe(true);
  });

  it('el área para tocarlo va debajo de los pines, y sin ventanita no existe', () => {
    tu.mostrar(posicionDePrueba(centro, 10));
    expect(mapa.getContainer().querySelector('.toque-ubicacion')).toBeNull();

    const otro = new TuUbicacionEnMapa(mapa, () => ({}));
    otro.mostrar(posicionDePrueba(centro, 10));
    const pin = L.marker([centro.lat, centro.lng], { icon: iconoParqueo('Centro') }).addTo(mapa);
    const nivel = (e?: HTMLElement | null) => Number(e?.style.zIndex);
    const toque = mapa.getContainer().querySelector<HTMLElement>('.toque-ubicacion');

    expect(nivel(toque)).toBeLessThan(nivel(pin.getElement()));
    expect(nivel(flecha().parentElement)).toBeGreaterThan(nivel(pin.getElement()));
    otro.mostrar(null);
    expect(mapa.getContainer().querySelector('.toque-ubicacion')).toBeNull();
  });

  it('sin posición no muestra nada', () => {
    tu.mostrar(posicionDePrueba(centro, 25));
    tu.mostrar(null);

    expect(capas(mapa, L.Circle)).toHaveLength(0);
    expect(capas(mapa, L.Marker)).toHaveLength(0);
  });
});

describe('CaminoEnMapa', () => {
  let mapa: L.Map;
  let camino: CaminoEnMapa;
  const otro = { lat: 19.452, lng: -70.6937 };
  const clases = () => capas(mapa, L.Polyline).map((linea) => linea.options.className);

  beforeEach(() => {
    mapa = crearMapa(contenedor()).setView([centro.lat, centro.lng], 16);
    camino = new CaminoEnMapa(mapa);
  });

  afterEach(() => mapa.remove());

  it('con ruta dibuja la línea roja sobre su borde blanco', () => {
    camino.mostrar([otro, centro], [otro, centro]);

    expect(clases()).toEqual(['ruta-borde', 'ruta']);
    expect(capas(mapa, L.Polyline)[1].getLatLngs()).toEqual([
      L.latLng(otro.lat, otro.lng),
      L.latLng(centro.lat, centro.lng),
    ]);
  });

  it('sin ruta dibuja la línea recta', () => {
    camino.mostrar(null, [otro, centro]);

    expect(clases()).toEqual(['linea-recta']);
  });

  it('al cambiar de una a la otra no deja la anterior', () => {
    camino.mostrar(null, [otro, centro]);
    camino.mostrar([otro, centro], [otro, centro]);
    camino.mostrar(null, null);

    expect(clases()).toEqual([]);
  });
});
