import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ModalController } from '@ionic/angular/lazy';
import { proveerAlmacenamientoFalso } from '../../testing/almacenamiento-falso';
import { MapaPage } from './mapa.page';

describe('MapaPage', () => {
  let component: MapaPage;
  let fixture: ComponentFixture<MapaPage>;

  beforeEach(() => {
    // jsdom no trae ResizeObserver; para estas pruebas basta uno que no haga nada
    globalThis.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };

    TestBed.configureTestingModule({
      providers: [provideRouter([]), proveerAlmacenamientoFalso()],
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
});
