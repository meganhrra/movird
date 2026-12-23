import { ComponentFixture, TestBed } from '@angular/core/testing';
import * as L from 'leaflet';
import type { Posicion } from '../../services/ubicacion.service';
import { posicionDePrueba } from '../../testing/ubicacion-falsa';
import { MiniMapaUbicacionComponent } from './mini-mapa-ubicacion.component';

const CENTRO = { lat: 19.45003, lng: -70.69638 };

// jsdom no trae ResizeObserver ni mide: este avisa una vez con el tamaño del mini mapa
class ResizeObserverFalso {
  constructor(private avisar: () => void) {}
  observe(elemento: HTMLElement) {
    Object.defineProperty(elemento, 'clientWidth', { value: 358 });
    Object.defineProperty(elemento, 'clientHeight', { value: 160 });
    this.avisar();
  }
  disconnect() {}
}

describe('MiniMapaUbicacionComponent', () => {
  let fixture: ComponentFixture<MiniMapaUbicacionComponent>;
  const original = globalThis.ResizeObserver;
  const host = () => fixture.nativeElement as HTMLElement;
  const zoom = () =>
    Number(host().querySelector<HTMLImageElement>('.leaflet-tile')!.src.split('/').at(-3));

  function mostrar(posicion: Posicion) {
    fixture = TestBed.createComponent(MiniMapaUbicacionComponent);
    fixture.componentRef.setInput('posicion', posicion);
    fixture.detectChanges();
  }

  // Dónde quedó un elemento de Leaflet dentro del cuadro, en píxeles
  function lugar(elemento: HTMLElement): L.Point {
    const panel = host().querySelector<HTMLElement>('.leaflet-map-pane')!;
    return L.DomUtil.getPosition(elemento).add(L.DomUtil.getPosition(panel));
  }

  beforeAll(() => {
    globalThis.ResizeObserver = ResizeObserverFalso as unknown as typeof ResizeObserver;
  });

  afterAll(() => {
    globalThis.ResizeObserver = original;
  });

  it('pone tu punto azul en el centro, sin parqueos', () => {
    mostrar(posicionDePrueba(CENTRO, 12));

    const punto = host().querySelector<HTMLElement>('.punto-usuario')!;
    const { x, y } = lugar(punto);
    expect(Math.abs(x - 358 / 2)).toBeLessThanOrEqual(1);
    expect(Math.abs(y - 160 / 2)).toBeLessThanOrEqual(1);
    expect(host().querySelector('.marcador-parqueo')).toBeNull();
  });

  it('dibuja el círculo de precisión y, con menos precisión, se aleja para que quepa', () => {
    mostrar(posicionDePrueba(CENTRO, 12));
    const cerca = zoom();
    expect(host().querySelector('path.circulo-precision')).not.toBeNull();

    mostrar(posicionDePrueba(CENTRO, 400));

    expect(zoom()).toBeLessThan(cerca);
  });

  it('cuando te mueves, mueve el mismo punto', () => {
    mostrar(posicionDePrueba(CENTRO, 12));
    const punto = host().querySelector('.punto-usuario');

    fixture.componentRef.setInput('posicion', posicionDePrueba({ lat: 19.451, lng: -70.697 }, 12));
    fixture.detectChanges();

    expect(host().querySelectorAll('.punto-usuario')).toHaveLength(1);
    expect(host().querySelector('.punto-usuario')).toBe(punto);
  });

  it('no se mueve con los dedos y la atribución de OpenStreetMap se ve', () => {
    mostrar(posicionDePrueba(CENTRO, 12));

    const atribucion = host().querySelector('.leaflet-control-attribution');
    expect(atribucion?.textContent).toContain('OpenStreetMap contributors');
    expect(host().querySelector('.leaflet-grab')).toBeNull();
  });
});
