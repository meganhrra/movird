import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ModalController } from '@ionic/angular/lazy';
import { proveerAlmacenamientoFalso } from '../../testing/almacenamiento-falso';
import { iconosSinOcultar } from '../../testing/accesibilidad';
import { FAVORITOS_INICIALES } from '../../data/parqueos';
import { FavoritosService } from '../../services/favoritos.service';
import { FavoritosPage } from './favoritos.page';

describe('FavoritosPage', () => {
  let component: FavoritosPage;
  let fixture: ComponentFixture<FavoritosPage>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), proveerAlmacenamientoFalso()],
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

  it('sin favoritos muestra el aviso y lleva a ver parqueos', async () => {
    const favoritos = TestBed.inject(FavoritosService);
    for (const id of FAVORITOS_INICIALES) {
      await favoritos.cambiar(id, false);
    }
    fixture.detectChanges();

    const vacio = fixture.nativeElement.querySelector('app-estado-vacio') as HTMLElement;
    expect(vacio.querySelector('h2')?.textContent?.trim()).toBe('No tienes parqueos guardados');
    expect(vacio.querySelector('ion-button')?.textContent?.trim()).toBe('Ver parqueos');
    // La ayuda de deslizar no tiene sentido sin tarjetas
    expect(fixture.nativeElement.querySelector('.ayuda')).toBeNull();
    expect(iconosSinOcultar(fixture.nativeElement)).toEqual([]);
  });
});
