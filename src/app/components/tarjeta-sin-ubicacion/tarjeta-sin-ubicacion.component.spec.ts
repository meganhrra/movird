import { ComponentFixture, TestBed } from '@angular/core/testing';

import { UbicacionService } from '../../services/ubicacion.service';
import { iconosSinOcultar } from '../../testing/accesibilidad';
import { PluginBluetoothFalso, proveerBluetoothFalso } from '../../testing/bluetooth-falso';
import { UbicacionFalsa, proveerUbicacionFalsa } from '../../testing/ubicacion-falsa';
import { TarjetaSinUbicacionComponent } from './tarjeta-sin-ubicacion.component';

describe('TarjetaSinUbicacionComponent', () => {
  let fixture: ComponentFixture<TarjetaSinUbicacionComponent>;
  let ubicacion: UbicacionFalsa;
  let plugin: PluginBluetoothFalso;

  const boton = () => fixture.nativeElement.querySelector('ion-button') as HTMLElement | null;
  const texto = () => (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ');

  beforeEach(() => {
    plugin = new PluginBluetoothFalso();
    TestBed.configureTestingModule({
      imports: [TarjetaSinUbicacionComponent],
      providers: [proveerUbicacionFalsa(), proveerBluetoothFalso(plugin)],
    });
    ubicacion = TestBed.inject(UbicacionService) as unknown as UbicacionFalsa;
    fixture = TestBed.createComponent(TarjetaSinUbicacionComponent);
    fixture.detectChanges();
  });

  it('antes de pedir la ubicación invita a activarla, y «Activar» la pide', () => {
    expect(texto()).toContain('Activa tu ubicación');
    expect(boton()?.textContent?.trim()).toBe('Activar');

    boton()!.click();

    expect(ubicacion.vecesPedida).toBe(1);
  });

  it('mientras busca no ofrece ningún botón', () => {
    ubicacion.estado.set('buscando');
    fixture.detectChanges();

    expect(texto()).toContain('Buscando tu ubicación');
    expect(boton()).toBeNull();
    expect(fixture.nativeElement.querySelector('[role="status"]')).not.toBeNull();
  });

  it('sin permiso lleva a los ajustes de la app', () => {
    ubicacion.estado.set('sin-permiso');
    fixture.detectChanges();

    expect(boton()?.textContent?.trim()).toBe('Abrir ajustes');

    boton()!.click();

    expect(plugin.llamo('openAppSettings')).toBe(true);
    expect(ubicacion.vecesPedida).toBe(0);
  });

  it('con la ubicación apagada, «Activar» vuelve a pedirla', () => {
    ubicacion.estado.set('apagada');
    fixture.detectChanges();

    expect(texto()).toContain('La ubicación está apagada');

    boton()!.click();

    expect(ubicacion.vecesPedida).toBe(1);
  });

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
