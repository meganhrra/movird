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
import { InicioPage } from './inicio.page';

describe('InicioPage', () => {
  let component: InicioPage;
  let fixture: ComponentFixture<InicioPage>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), proveerAlmacenamientoFalso(), proveerUbicacionFalsa()],
    });
    // La tarjeta puede abrir la ventana de Bluetooth; en estas pruebas no se abre ninguna
    TestBed.overrideProvider(ModalController, { useValue: { create: vi.fn() } });
    fixture = TestBed.createComponent(InicioPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('los íconos no se anuncian como imágenes sin nombre', () => {
    expect(iconosSinOcultar(fixture.nativeElement)).toEqual([]);
  });

  describe('ubicación', () => {
    let ubicacion: UbicacionFalsa;
    const nombres = () =>
      Array.from(fixture.nativeElement.querySelectorAll('ion-card-title')).map((t) =>
        (t as HTMLElement).textContent?.trim(),
      );

    beforeEach(() => {
      ubicacion = TestBed.inject(UbicacionService) as unknown as UbicacionFalsa;
    });

    it('sin ubicación muestra la tarjeta para activarla y no inventa distancias', () => {
      expect(fixture.nativeElement.querySelector('app-tarjeta-sin-ubicacion')).not.toBeNull();
      expect(fixture.nativeElement.querySelector('ion-card-subtitle')?.textContent?.trim()).toBe(
        'Público',
      );
    });

    it('con ubicación quita la tarjeta y muestra los 3 parqueos más cercanos', () => {
      // Pegado a Los Jardines
      ubicacion.posicion.set(posicionDePrueba({ lat: 19.4592, lng: -70.6944 }));
      ubicacion.estado.set('en-vivo');
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('app-tarjeta-sin-ubicacion')).toBeNull();
      expect(nombres()).toEqual([
        'Parqueo Los Jardines',
        'Parqueo Las Carreras',
        'Parqueo Monumento',
      ]);
    });

    it('al entrar lee la ubicación, y al actualizar también', async () => {
      component.ionViewWillEnter();
      expect(ubicacion.vecesRevisada).toBe(1);

      const completar = vi.fn();
      await component.actualizarOpciones({ target: { complete: completar } } as never);

      expect(ubicacion.vecesRevisada).toBe(2);
      expect(completar).toHaveBeenCalled();
    });
  });

  it('sin resultados, el aviso queda fuera de la lista', () => {
    component.busqueda.set('zzzz');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('p.vacio')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('ion-list')).toBeNull();
  });

  it('el mini mapa abre el Mapa y no se repite con otro enlace', () => {
    const miniMapa = fixture.nativeElement.querySelector('a.mini-mapa') as HTMLAnchorElement;

    expect(miniMapa.getAttribute('href')).toBe('/mapa');
    expect(miniMapa.getAttribute('aria-label')).toBe('Abrir el mapa');
    expect(fixture.nativeElement.textContent).not.toContain('Ver mapa completo');
  });
});
