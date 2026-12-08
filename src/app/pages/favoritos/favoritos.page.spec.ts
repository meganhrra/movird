import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ModalController } from '@ionic/angular/lazy';
import { proveerAlmacenamientoFalso } from '../../testing/almacenamiento-falso';
import { iconosSinOcultar } from '../../testing/accesibilidad';
import { FavoritosPage } from './favoritos.page';

describe('FavoritosPage', () => {
  let component: FavoritosPage;
  let fixture: ComponentFixture<FavoritosPage>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [proveerAlmacenamientoFalso()],
    });
    // La tarjeta puede abrir la ventana de Bluetooth; en estas pruebas no se abre ninguna
    TestBed.overrideProvider(ModalController, { useValue: { create: vi.fn() } });
    fixture = TestBed.createComponent(FavoritosPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('los íconos no se anuncian como imágenes sin nombre', async () => {
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('ion-item-option')).not.toBeNull();
    });

    expect(iconosSinOcultar(fixture.nativeElement)).toEqual([]);
  });
});
