import { PROBLEMAS_UBICACION } from '../../components/problema-ubicacion/problema-ubicacion.component';
import { signal } from '@angular/core';
import { SesionService } from '../../services/sesion.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ModalController, NavController } from '@ionic/angular/lazy';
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
      providers: [
        provideRouter([]),
        proveerAlmacenamientoFalso(),
        proveerUbicacionFalsa(),
        {
          provide: SesionService,
          useValue: { invitado: signal(false) },
        },
      ],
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

    it.each(['desactivada', 'sin-permiso', 'apagada'] as const)(
      'con ubicación %s muestra una sola tarjeta para permitir el acceso',
      (estado) => {
        ubicacion.posicion.set(posicionDePrueba({ lat: 19.4592, lng: -70.6944 }));
        ubicacion.estado.set(estado);
        component.busqueda.set('Jardines');
        fixture.detectChanges();
        const tarjetas = fixture.nativeElement.querySelectorAll('app-tarjeta-sin-ubicacion');
        expect(tarjetas).toHaveLength(1);
        expect(tarjetas[0].textContent).toContain(PROBLEMAS_UBICACION[estado]!.titulo);
        expect(fixture.nativeElement.querySelectorAll('app-tarjeta-parqueo')).toHaveLength(0);
        expect(fixture.nativeElement.querySelectorAll('.marcador-parqueo')).toHaveLength(0);
        expect(
          fixture.nativeElement.querySelector('.seccion-header a[routerLink="/resultados"]'),
        ).toBeNull();
        expect(fixture.nativeElement.querySelector('ion-searchbar').disabled).toBe(true);
        expect(fixture.nativeElement.querySelector('.vacio')).toBeNull();
        const navegar = vi
          .spyOn(TestBed.inject(NavController), 'navigateForward')
          .mockResolvedValue(true);
        tarjetas[0].querySelector('ion-button').click();
        expect(navegar).toHaveBeenCalledWith('/configuracion', {
          queryParams: { acceso: 'ubicacion' },
        });
        ubicacion.estado.set('en-vivo');
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('app-tarjeta-sin-ubicacion')).toBeNull();
        expect(nombres()).toEqual(['Parqueo Los Jardines']);
        expect(fixture.nativeElement.querySelector('ion-searchbar').disabled).toBe(false);
      },
    );

    it('muestra solo la búsqueda mientras no hay posición y luego reemplaza el aviso por las tarjetas', () => {
      ubicacion.posicion.set(null);
      ubicacion.estado.set('buscando');
      fixture.detectChanges();
      expect(
        fixture.nativeElement.querySelector('app-tarjeta-sin-ubicacion').textContent,
      ).toContain('Buscando tu ubicación');
      expect(fixture.nativeElement.querySelectorAll('app-tarjeta-parqueo')).toHaveLength(0);
      expect(fixture.nativeElement.querySelector('.vacio')).toBeNull();
      expect(
        fixture.nativeElement.querySelector('.seccion-header a[routerLink="/resultados"]'),
      ).toBeNull();
      ubicacion.posicion.set(posicionDePrueba({ lat: 19.4592, lng: -70.6944 }));
      ubicacion.estado.set('en-vivo');
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('app-tarjeta-sin-ubicacion')).toBeNull();
      expect(fixture.nativeElement.querySelectorAll('app-tarjeta-parqueo')).toHaveLength(3);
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
