import { ComponentFixture, TestBed } from '@angular/core/testing';
import * as L from 'leaflet';
import { PARQUEOS } from '../../data/parqueos';
import { posicionDePrueba } from '../../testing/ubicacion-falsa';
import { MapaParqueoComponent } from './mapa-parqueo.component';

// jsdom no trae ResizeObserver ni mide: este avisa una vez con el tamaño que pide la prueba
let tamanoSimulado = { ancho: 0, alto: 0 };
class ResizeObserverFalso {
  constructor(private avisar: () => void) {}
  observe(elemento: HTMLElement) {
    Object.defineProperty(elemento, 'clientWidth', { value: tamanoSimulado.ancho });
    Object.defineProperty(elemento, 'clientHeight', { value: tamanoSimulado.alto });
    this.avisar();
  }
  disconnect() {}
}

describe('MapaParqueoComponent', () => {
  let fixture: ComponentFixture<MapaParqueoComponent>;
  const original = globalThis.ResizeObserver;
  const host = () => fixture.nativeElement as HTMLElement;
  const marcadores = () =>
    Array.from(host().querySelectorAll<HTMLElement>('.leaflet-marker-icon.marcador-parqueo'));

  function mostrar(entradas: Record<string, unknown>, ancho = 378, alto = 150) {
    tamanoSimulado = { ancho, alto };
    fixture = TestBed.createComponent(MapaParqueoComponent);
    for (const [nombre, valor] of Object.entries(entradas)) {
      fixture.componentRef.setInput(nombre, valor);
    }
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

  it('muestra el parqueo con su nombre encima', () => {
    mostrar({ parqueo: PARQUEOS[0] });

    expect(marcadores()).toHaveLength(1);
    expect(marcadores()[0].querySelector('.etiqueta')?.textContent).toBe('Parqueo Centro');
  });

  it('pone el parqueo en el centro, a la altura que se pide', () => {
    mostrar({ parqueo: PARQUEOS[0], ancla: 0.57 }); // mini mapa de Detalles

    const { x, y } = lugar(marcadores()[0]);
    // Leaflet redondea a píxeles enteros
    expect(Math.abs(x - 378 / 2)).toBeLessThanOrEqual(1);
    expect(Math.abs(y - 150 * 0.57)).toBeLessThanOrEqual(1);
  });

  it('sin parqueo muestra todos, sin nombres (Inicio)', () => {
    mostrar({});

    expect(marcadores()).toHaveLength(PARQUEOS.length);
    expect(host().querySelector('.etiqueta')).toBeNull();
  });

  it('con una lista muestra esos, con nombre solo en el elegido, y se elige tocando un pin', () => {
    const parqueos = [PARQUEOS[0], PARQUEOS[2], PARQUEOS[4]];
    const elegir = vi.fn();
    mostrar({ parqueos, parqueo: parqueos[0], movible: true });
    fixture.componentInstance.elegir.subscribe(elegir);

    expect(marcadores().map((m) => m.title)).toEqual(parqueos.map((p) => p.nombre));
    expect(host().querySelectorAll('.etiqueta')).toHaveLength(1);
    marcadores()[1].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(elegir).toHaveBeenLastCalledWith(parqueos[1]);
    // Fuera de los pines, ninguno
    fixture.componentInstance['mapa']()!.fire('click');
    expect(elegir).toHaveBeenLastCalledWith(null);
  });

  it('con una lista se ven todos entre lo que tapa la pantalla', () => {
    const tapado = { arriba: 184, abajo: 212 };
    mostrar({ parqueos: PARQUEOS, tapado, movible: true }, 390, 844);

    // También después de elegir uno, que acerca el mapa, y quitarlo
    host().dispatchEvent(new Event('pointerdown'));
    fixture.componentRef.setInput('parqueo', PARQUEOS[2]);
    fixture.detectChanges();
    host().dispatchEvent(new Event('pointerdown'));
    fixture.componentRef.setInput('parqueo', undefined);
    fixture.detectChanges();

    for (const { x, y } of marcadores().map(lugar)) {
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(390);
      expect(y).toBeGreaterThan(tapado.arriba);
      expect(y).toBeLessThan(844 - tapado.abajo);
    }
  });

  it('puede ocultar los parqueos de la vista previa y volver a mostrarlos', () => {
    mostrar({ mostrarParqueos: false });
    expect(marcadores()).toHaveLength(0);
    fixture.componentRef.setInput('mostrarParqueos', true);
    fixture.detectChanges();
    expect(marcadores()).toHaveLength(PARQUEOS.length);
  });

  it('con tu posición dibuja tu punto y la línea recta hasta el parqueo, los dos a la vista', () => {
    mostrar({ parqueo: PARQUEOS[2], tu: posicionDePrueba(PARQUEOS[0].coordenadas, 15) }, 412, 600);

    const tuPunto = host().querySelector<HTMLElement>('.punto-usuario')!;
    expect(host().querySelector('path.linea-recta')).not.toBeNull();
    for (const { x, y } of [lugar(tuPunto), lugar(marcadores()[0])]) {
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(412);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(600);
    }
  });

  it('cuando llega tu posición nueva, mueve tu punto sin rehacer el marcador del parqueo', () => {
    mostrar({ parqueo: PARQUEOS[2], tu: posicionDePrueba(PARQUEOS[0].coordenadas, 15) }, 412, 600);
    const marcador = marcadores()[0];

    fixture.componentRef.setInput('tu', posicionDePrueba(PARQUEOS[1].coordenadas, 15));
    fixture.detectChanges();

    expect(marcadores()[0]).toBe(marcador);
    expect(host().querySelectorAll('.punto-usuario')).toHaveLength(1);
  });

  it('sin tu posición no hay punto ni línea', () => {
    mostrar({ parqueo: PARQUEOS[2], tu: null });

    expect(host().querySelector('.punto-usuario')).toBeNull();
    expect(host().querySelector('path.linea-recta')).toBeNull();
  });

  it('con un camino dibuja la ruta por calles, con su borde, y no la línea recta', () => {
    const camino = [
      PARQUEOS[0].coordenadas,
      { lat: 19.4533, lng: -70.6976 },
      PARQUEOS[2].coordenadas,
    ];
    mostrar({ parqueo: PARQUEOS[2], tu: posicionDePrueba(PARQUEOS[0].coordenadas, 15), camino });

    expect(host().querySelector('path.ruta')).not.toBeNull();
    expect(host().querySelector('path.ruta-borde')).not.toBeNull();
    expect(host().querySelector('path.linea-recta')).toBeNull();
  });

  it('el encuadre deja ver todo el camino, aunque se aleje de la línea recta', () => {
    const zoom = () =>
      Number(host().querySelector<HTMLImageElement>('.leaflet-tile')!.src.split('/').at(-3));
    const tu = posicionDePrueba(PARQUEOS[0].coordenadas, 15);
    mostrar({ parqueo: PARQUEOS[2], tu }, 412, 600);
    const sinCamino = zoom();

    const desvio = [PARQUEOS[0].coordenadas, { lat: 19.462, lng: -70.71 }, PARQUEOS[2].coordenadas];
    mostrar({ parqueo: PARQUEOS[2], tu, camino: desvio }, 412, 600);

    expect(zoom()).toBeLessThan(sinCamino);
  });

  it('quieto, la atribución va sin enlaces porque el mapa está dentro de algo que se toca', () => {
    mostrar({ parqueo: PARQUEOS[0] });

    const atribucion = host().querySelector('.leaflet-control-attribution');
    expect(atribucion?.textContent).toContain('OpenStreetMap contributors');
    expect(atribucion?.querySelector('a')).toBeNull();
  });

  it('movible, la atribución enlaza a la licencia de OpenStreetMap', () => {
    mostrar({ parqueo: PARQUEOS[0], movible: true });

    expect(
      host().querySelector('.leaflet-control-attribution a[href*="openstreetmap.org/copyright"]'),
    ).not.toBeNull();
  });
});
