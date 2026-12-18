import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ModalController } from '@ionic/angular/lazy';
import { UbicacionService } from '../../services/ubicacion.service';
import { proveerAlmacenamientoFalso } from '../../testing/almacenamiento-falso';
import {
  UbicacionFalsa,
  posicionDePrueba,
  proveerUbicacionFalsa,
} from '../../testing/ubicacion-falsa';
import { iconosSinOcultar } from '../../testing/accesibilidad';
import { PARQUEOS } from '../../data/parqueos';
import { MapaPage } from './mapa.page';

describe('MapaPage', () => {
  let component: MapaPage;
  let fixture: ComponentFixture<MapaPage>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), proveerAlmacenamientoFalso(), proveerUbicacionFalsa()],
    });
    // La tarjeta puede abrir la ventana de Bluetooth; en estas pruebas no se abre ninguna
    TestBed.overrideProvider(ModalController, { useValue: { create: vi.fn() } });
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
});
