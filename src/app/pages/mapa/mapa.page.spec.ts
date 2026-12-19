import { ComponentFixture, TestBed } from '@angular/core/testing';
import * as L from 'leaflet';
import { provideRouter } from '@angular/router';
import { MenuController, ModalController } from '@ionic/angular/lazy';
import { proveerAlmacenamientoFalso } from '../../testing/almacenamiento-falso';
import {
  UbicacionFalsa,
  posicionDePrueba,
  proveerUbicacionFalsa,
} from '../../testing/ubicacion-falsa';
import { iconosSinOcultar } from '../../testing/accesibilidad';
import { PARQUEOS } from '../../data/parqueos';
import { UbicacionService } from '../../services/ubicacion.service';
import { MapaPage } from './mapa.page';

describe('MapaPage', () => {
  let component: MapaPage;
  let fixture: ComponentFixture<MapaPage>;
  let menu: { swipeGesture: ReturnType<typeof vi.fn> };
  let ubicacion: UbicacionFalsa;

  const marcadores = (): HTMLElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('.leaflet-marker-icon.marcador-parqueo'));

  beforeEach(() => {
    menu = { swipeGesture: vi.fn() };
    TestBed.configureTestingModule({
      providers: [provideRouter([]), proveerAlmacenamientoFalso(), proveerUbicacionFalsa()],
    });
    // La tarjeta puede abrir la ventana de Bluetooth; en estas pruebas no se abre ninguna
    TestBed.overrideProvider(ModalController, { useValue: { create: vi.fn() } });
    TestBed.overrideProvider(MenuController, { useValue: menu });
    ubicacion = TestBed.inject(UbicacionService) as unknown as UbicacionFalsa;
    fixture = TestBed.createComponent(MapaPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('los íconos no se anuncian como imágenes sin nombre', () => {
    expect(iconosSinOcultar(fixture.nativeElement)).toEqual([]);
  });

  it('el panel muestra primero los parqueos más cercanos a ti, con su distancia', () => {
    const ubicacion = TestBed.inject(UbicacionService) as unknown as UbicacionFalsa;
    // Pegado a Los Jardines
    ubicacion.posicion.set(posicionDePrueba({ lat: 19.4592, lng: -70.6944 }));
    fixture.detectChanges();

    const filas = Array.from<HTMLElement>(
      fixture.nativeElement.querySelectorAll('ion-list.cercanos ion-item'),
    ).map((f) => [
      f.querySelector('ion-label')?.textContent,
      f.querySelector('ion-note')?.textContent,
    ]);
    expect(filas).toEqual([
      ['Parqueo Los Jardines', '10 m'],
      ['Parqueo Las Carreras', '760 m'],
      ['Parqueo Monumento', '800 m'],
    ]);
  });

  it('sin ubicación el panel no muestra distancias', () => {
    expect(fixture.nativeElement.querySelector('ion-list.cercanos ion-note')).toBeNull();
  });

  it('sin resultados, el aviso queda fuera de la lista', () => {
    component.buscar('zzzz');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.sin-resultados')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('ion-list.cercanos')).toBeNull();
  });

  it('la ventana de filtros tiene nombre para el lector de pantalla', () => {
    const ventana: HTMLElement = fixture.nativeElement.querySelector('ion-modal.hoja-filtros');
    // Cuando Ionic ya registró ion-modal, el nombre pasa del elemento al diálogo de adentro
    const dialogo = ventana.shadowRoot?.querySelector('[role="dialog"]');
    const nombre = ventana.getAttribute('aria-label') ?? dialogo?.getAttribute('aria-label');

    expect(nombre).toBe('Filtros');
  });

  it('la tarjeta del parqueo elegido ofrece «Cómo llegar»', () => {
    component.seleccionado.set(PARQUEOS[2]);
    fixture.detectChanges();

    const botones = fixture.nativeElement.querySelectorAll(
      'app-tarjeta-parqueo .acciones ion-button',
    );
    expect(
      Array.from(botones as NodeListOf<HTMLElement>).map((b) => b.textContent?.trim()),
    ).toEqual(['Ver detalles', 'Cómo llegar']);
  });

  it('muestra un marcador por parqueo, con su nombre para el lector de pantalla', () => {
    expect(marcadores().map((m) => m.title)).toEqual(PARQUEOS.map((p) => p.nombre));
    expect(marcadores().every((m) => m.getAttribute('role') === 'button')).toBe(true);
  });

  it('el mapa solo muestra los parqueos que coinciden con la búsqueda', () => {
    component.buscar('Monumento');
    fixture.detectChanges();

    expect(marcadores().map((m) => m.title)).toEqual(['Parqueo Monumento']);
  });

  it('al tocar un marcador se elige ese parqueo y se marca en el mapa', () => {
    component.cambiarPanel(true);
    const monumento = marcadores().find((m) => m.title === 'Parqueo Monumento')!;

    monumento.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    expect(component.seleccionado().nombre).toBe('Parqueo Monumento');
    expect(component.panelBajado()).toBe(false);
    const elegido = marcadores().find((m) => m.classList.contains('elegido'));
    expect(elegido?.querySelector('.etiqueta')?.textContent).toBe('Parqueo Monumento');
    expect(marcadores().filter((m) => m.classList.contains('elegido'))).toHaveLength(1);
  });

  it('muestra la atribución de OpenStreetMap', () => {
    const atribucion = fixture.nativeElement.querySelector('.leaflet-control-attribution');

    expect(atribucion?.textContent).toContain('OpenStreetMap contributors');
  });

  it('solo anima el encuadre cuando se toca el botón de centrar', () => {
    const encuadrar = vi.spyOn(L.Map.prototype, 'fitBounds');

    component.cambiarPanel(true);
    expect(encuadrar.mock.lastCall?.[1]?.animate).toBe(false);

    fixture.nativeElement.querySelector('.recentrar').click();
    expect(encuadrar.mock.lastCall?.[1]?.animate).toBe(true);
    encuadrar.mockRestore();
  });

  it('mientras se ve el mapa, deslizar desde el borde no abre el menú', () => {
    component.ionViewWillEnter();
    expect(menu.swipeGesture).toHaveBeenLastCalledWith(false);

    component.ionViewWillLeave();
    expect(menu.swipeGesture).toHaveBeenLastCalledWith(true);
  });

  describe('tu ubicación', () => {
    const tuPunto = (): HTMLElement | null =>
      fixture.nativeElement.querySelector('.leaflet-marker-icon.punto-usuario');

    // jsdom no mide nada: se le da al mapa el tamaño de un teléfono
    function darTamano(ancho: number, alto: number) {
      const mapa: HTMLElement = fixture.nativeElement.querySelector('.mapa');
      Object.defineProperty(mapa, 'clientWidth', { value: ancho });
      Object.defineProperty(mapa, 'clientHeight', { value: alto });
      component.ionViewDidEnter();
    }

    // Dónde quedó el punto azul dentro del mapa, en píxeles
    function lugarDelPunto(): L.Point {
      const panel = fixture.nativeElement.querySelector('.leaflet-map-pane');
      return L.DomUtil.getPosition(tuPunto()!).add(L.DomUtil.getPosition(panel));
    }

    it('sigue la ubicación solo mientras se ve el Mapa', () => {
      component.ionViewWillEnter();
      expect(ubicacion.siguiendo()).toBe(true);

      component.ionViewWillLeave();
      expect(ubicacion.siguiendo()).toBe(false);
    });

    it('sin posición no hay punto azul', () => {
      expect(tuPunto()).toBeNull();
    });

    it('muestra tu punto con el círculo de precisión', () => {
      ubicacion.posicion.set(posicionDePrueba(PARQUEOS[0].coordenadas, 20));
      fixture.detectChanges();

      expect(tuPunto()).not.toBeNull();
      expect(fixture.nativeElement.querySelector('path.circulo-precision')).not.toBeNull();
    });

    it('al llegar tu posición, el mapa se centra en ti entre el buscador y el panel', () => {
      darTamano(400, 800);
      ubicacion.posicion.set(posicionDePrueba({ lat: 19.46, lng: -70.7 }, 20));
      fixture.detectChanges();

      // A la mitad de lo libre: debajo del buscador (136 + 72) y encima del panel (0 + 36)
      const { x, y } = lugarDelPunto();
      expect(Math.abs(x - 200)).toBeLessThanOrEqual(1);
      expect(Math.abs(y - (208 + 764) / 2)).toBeLessThanOrEqual(1);
    });

    it('si moviste el mapa, no te vuelve a centrar solo', () => {
      darTamano(400, 800);
      ubicacion.posicion.set(posicionDePrueba({ lat: 19.46, lng: -70.7 }, 20));
      fixture.detectChanges();
      const antes = lugarDelPunto();

      fixture.nativeElement.querySelector('.mapa').dispatchEvent(new Event('pointerdown'));
      ubicacion.posicion.set(posicionDePrueba({ lat: 19.461, lng: -70.7 }, 20));
      fixture.detectChanges();

      expect(lugarDelPunto().y).toBeLessThan(antes.y - 20);
    });
  });
});
