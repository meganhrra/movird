import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PluginBluetoothFalso, proveerBluetoothFalso } from '../../testing/bluetooth-falso';
import { iconosSinOcultar } from '../../testing/accesibilidad';
import { ProblemaBluetoothComponent } from './problema-bluetooth.component';

describe('ProblemaBluetoothComponent', () => {
  let plugin: PluginBluetoothFalso;
  let fixture: ComponentFixture<ProblemaBluetoothComponent>;

  function botones(): HTMLElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('ion-button'));
  }

  beforeEach(() => {
    plugin = new PluginBluetoothFalso();
    TestBed.configureTestingModule({
      imports: [ProblemaBluetoothComponent],
      providers: [proveerBluetoothFalso(plugin)],
    });
    fixture = TestBed.createComponent(ProblemaBluetoothComponent);
  });

  it('con el Bluetooth apagado lleva a los ajustes de Bluetooth', () => {
    fixture.componentRef.setInput('estado', 'apagado');
    fixture.detectChanges();

    botones()[0].click();

    expect(plugin.llamo('openBluetoothSettings')).toBe(true);
  });

  it('sin permiso lleva a los ajustes de la app', () => {
    fixture.componentRef.setInput('estado', 'sin-permiso');
    fixture.detectChanges();

    botones()[0].click();

    expect(plugin.llamo('openAppSettings')).toBe(true);
  });

  it('con la ubicación apagada lleva a los ajustes de ubicación', () => {
    fixture.componentRef.setInput('estado', 'ubicacion-apagada');
    fixture.detectChanges();

    botones()[0].click();

    expect(plugin.llamo('openLocationSettings')).toBe(true);
  });

  it('avisa a la pantalla cuando el usuario quiere intentar de nuevo', () => {
    const reintentar = vi.fn();
    fixture.componentInstance.reintentar.subscribe(reintentar);
    fixture.componentRef.setInput('estado', 'apagado');
    fixture.detectChanges();

    botones()[1].click();

    expect(reintentar).toHaveBeenCalled();
  });

  it('si el teléfono no es compatible no ofrece intentar de nuevo', () => {
    fixture.componentRef.setInput('estado', 'no-compatible');
    fixture.detectChanges();

    expect(botones()).toHaveLength(0);
  });

  it('los íconos no se anuncian como imágenes sin nombre', () => {
    fixture.componentRef.setInput('estado', 'apagado');
    fixture.detectChanges();

    expect(iconosSinOcultar(fixture.nativeElement)).toEqual([]);
  });
});
