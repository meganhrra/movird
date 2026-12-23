import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NavController } from '@ionic/angular/lazy';

import { UbicacionService } from '../../services/ubicacion.service';
import { iconosSinOcultar } from '../../testing/accesibilidad';
import { PluginBluetoothFalso, proveerBluetoothFalso } from '../../testing/bluetooth-falso';
import { UbicacionFalsa, proveerUbicacionFalsa } from '../../testing/ubicacion-falsa';
import { TarjetaSinUbicacionComponent } from './tarjeta-sin-ubicacion.component';

describe('TarjetaSinUbicacionComponent', () => {
  let fixture: ComponentFixture<TarjetaSinUbicacionComponent>;
  let ubicacion: UbicacionFalsa;
  let plugin: PluginBluetoothFalso;
  let navegar: ReturnType<typeof vi.fn>;

  const boton = () => fixture.nativeElement.querySelector('ion-button') as HTMLElement | null;
  const texto = () => (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ');

  beforeEach(() => {
    plugin = new PluginBluetoothFalso();
    navegar = vi.fn();
    TestBed.configureTestingModule({
      imports: [TarjetaSinUbicacionComponent],
      providers: [
        proveerUbicacionFalsa(),
        proveerBluetoothFalso(plugin),
        { provide: NavController, useValue: { navigateForward: navegar } },
      ],
    });
    ubicacion = TestBed.inject(UbicacionService) as unknown as UbicacionFalsa;
    fixture = TestBed.createComponent(TarjetaSinUbicacionComponent);
    fixture.detectChanges();
  });

  it('antes de pedir la ubicación lleva a Configuración', () => {
    expect(texto()).toContain('Activa tu ubicación');
    expect(boton()?.textContent?.trim()).toBe('Configuración');
    boton()!.click();
    expect(navegar).toHaveBeenCalledWith('/configuracion', {
      queryParams: { acceso: 'ubicacion' },
    });
    expect(ubicacion.vecesPedida).toBe(0);
  });

  it('el lector de pantalla anuncia los problemas, no la invitación a activarla', () => {
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();

    ubicacion.estado.set('sin-senal');
    fixture.detectChanges();

    const aviso: HTMLElement = fixture.nativeElement.querySelector('[role="alert"]');
    expect(aviso.textContent).toContain('No pudimos encontrar tu ubicación');
    expect(aviso.querySelector('ion-button')).toBeNull();
  });

  it('mientras busca no ofrece ningún botón', () => {
    ubicacion.estado.set('buscando');
    fixture.detectChanges();

    expect(texto()).toContain('Buscando tu ubicación');
    expect(boton()).toBeNull();
    expect(fixture.nativeElement.querySelector('[role="status"]')).not.toBeNull();
  });

  it.each(['sin-permiso', 'apagada', 'desactivada'] as const)(
    'con %s dirige a Configuración',
    (estado) => {
      ubicacion.estado.set(estado);
      fixture.detectChanges();
      expect(boton()?.textContent?.trim()).toBe('Configuración');
      boton()!.click();
      expect(navegar).toHaveBeenCalledWith('/configuracion', {
        queryParams: { acceso: 'ubicacion' },
      });
      expect(ubicacion.vecesPedida).toBe(0);
    },
  );

  it('sin señal o con otro error ofrece intentar de nuevo', () => {
    for (const estado of ['sin-senal', 'error'] as const) {
      ubicacion.estado.set(estado);
      fixture.detectChanges();

      expect(boton()?.textContent?.trim()).toBe('Intentar de nuevo');
    }
  });

  it('los íconos no se anuncian como imágenes sin nombre', () => {
    expect(iconosSinOcultar(fixture.nativeElement)).toEqual([]);
  });
});
