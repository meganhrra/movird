import { ComponentFixture, TestBed } from '@angular/core/testing';
import { rutaDemo } from '../../data/mapa-imagen';
import { PARQUEOS } from '../../data/parqueos';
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
  const imagen = () => fixture.nativeElement.querySelector('img') as HTMLImageElement;
  const etiqueta = () => fixture.nativeElement.querySelector('.etiqueta') as HTMLElement | null;
  const desplazamiento = () => [parseFloat(imagen().style.left), parseFloat(imagen().style.top)];

  function mostrar(indice: number, ancho: number, alto: number, ancla = 0.5, conRuta = false) {
    tamanoSimulado = { ancho, alto };
    fixture = TestBed.createComponent(MapaParqueoComponent);
    fixture.componentRef.setInput('parqueo', PARQUEOS[indice]);
    fixture.componentRef.setInput('ancla', ancla);
    if (conRuta) {
      fixture.componentRef.setInput('ruta', rutaDemo(PARQUEOS[indice]));
      fixture.componentRef.setInput('escala', 0.44);
    }
    fixture.detectChanges();
  }

  const posicion = (selector: string) => {
    const el = fixture.nativeElement.querySelector(selector) as HTMLElement;
    return { x: parseFloat(el.style.left), y: parseFloat(el.style.top) };
  };

  beforeAll(() => {
    globalThis.ResizeObserver = ResizeObserverFalso as unknown as typeof ResizeObserver;
  });

  afterAll(() => {
    globalThis.ResizeObserver = original;
  });

  it('centra el marcador del parqueo y pone su nombre encima', () => {
    mostrar(0, 378, 150, 0.57); // mini mapa de Detalles

    // Centro está en el 41.67 % del ancho: 189 − 0.4167 × 693 ≈ −99.8
    const [x] = desplazamiento();
    expect(x).toBeCloseTo(-99.8, 0);
    expect(imagen().alt).toBe('Mapa de la zona de Parqueo Centro');
    expect(etiqueta()?.textContent?.trim()).toBe('Parqueo Centro');
  });

  it('en pantalla completa la imagen cubre todo, sin dejar bordes vacíos', () => {
    mostrar(1, 412, 915, 0.36); // Cómo llegar en el teléfono

    const [x, y] = desplazamiento();
    const ancho = parseFloat(imagen().style.width);
    const alto = (ancho * 2795) / 3300;
    expect(x).toBeLessThanOrEqual(0);
    expect(y).toBeLessThanOrEqual(0);
    // Medio píxel de margen por el redondeo
    expect(x + ancho).toBeGreaterThanOrEqual(411.5);
    expect(y + alto).toBeGreaterThanOrEqual(914.5);
  });

  it('sin marcador en la imagen muestra la zona, pero no inventa la etiqueta', () => {
    mostrar(4, 378, 150); // Los Jardines

    expect(imagen()).not.toBeNull();
    expect(etiqueta()).toBeNull();
  });

  // Cómo llegar en un teléfono: el mapa ocupa lo que deja libre la hoja (412 × 615)
  it.each([0, 1, 2, 3])(
    'con ruta, el parqueo %# y su etiqueta quedan completos a la vista',
    (indice) => {
      mostrar(indice, 412, 615, 0.55, true);

      const marca = posicion('.marca');
      expect(marca.x).toBeGreaterThanOrEqual(16 + 70);
      expect(marca.x).toBeLessThanOrEqual(412 - 16 - 70);
      expect(marca.y).toBeGreaterThanOrEqual(16 + 58);
      expect(marca.y).toBeLessThanOrEqual(615 - 16);
    },
  );

  it('con ruta, el camino empieza en el usuario y termina en el parqueo', () => {
    mostrar(2, 412, 615, 0.55, true); // Monumento: la ruta dobla en varias esquinas

    const tu = posicion('.tu');
    const marca = posicion('.marca');
    const lineas = Array.from(
      fixture.nativeElement.querySelectorAll('.ruta polyline'),
    ) as Element[];
    expect(lineas).toHaveLength(2); // borde blanco y línea roja
    for (const linea of lineas) {
      const puntos = linea
        .getAttribute('points')!
        .split(' ')
        .map((p) => p.split(',').map(Number));
      expect(puntos.length).toBe(rutaDemo(PARQUEOS[2])!.length);
      // El navegador guarda left / top con menos decimales que los puntos del SVG
      expect(puntos[0][0]).toBeCloseTo(tu.x, 1);
      expect(puntos[0][1]).toBeCloseTo(tu.y, 1);
      expect(puntos.at(-1)![0]).toBeCloseTo(marca.x, 1);
      expect(puntos.at(-1)![1]).toBeCloseTo(marca.y, 1);
    }
  });

  it('sin marcador no dibuja ruta', () => {
    mostrar(4, 412, 615, 0.55, true); // Los Jardines no tiene ruta ni marcador

    expect(fixture.nativeElement.querySelector('.ruta')).toBeNull();
    expect(fixture.nativeElement.querySelector('.tu')).toBeNull();
  });
});
