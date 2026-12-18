import { ComponentFixture, TestBed } from '@angular/core/testing';
import * as L from 'leaflet';
import { provideRouter } from '@angular/router';
import { MenuController, ModalController } from '@ionic/angular/lazy';
import { proveerAlmacenamientoFalso } from '../../testing/almacenamiento-falso';
import { iconosSinOcultar } from '../../testing/accesibilidad';
import { PARQUEOS } from '../../data/parqueos';
import { MapaPage } from './mapa.page';

describe('MapaPage', () => {
  let component: MapaPage;
  let fixture: ComponentFixture<MapaPage>;
  let menu: { swipeGesture: ReturnType<typeof vi.fn> };

  const marcadores = (): HTMLElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('.leaflet-marker-icon.marcador-parqueo'));

  beforeEach(() => {
    menu = { swipeGesture: vi.fn() };
    TestBed.configureTestingModule({
      providers: [provideRouter([]), proveerAlmacenamientoFalso()],
    });
    // La tarjeta puede abrir la ventana de Bluetooth; en estas pruebas no se abre ninguna
    TestBed.overrideProvider(ModalController, { useValue: { create: vi.fn() } });
    TestBed.overrideProvider(MenuController, { useValue: menu });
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
});
