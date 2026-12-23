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

  it.each([
    ['apagado', 'bluetooth'],
    ['sin-permiso', 'bluetooth'],
    ['desactivado', 'bluetooth'],
    ['ubicacion-apagada', 'ubicacion'],
  ] as const)('con %s dirige a Configuración', (estado, acceso) => {
    const configurar = vi.fn();
    fixture.componentInstance.configurar.subscribe(configurar);
    fixture.componentRef.setInput('estado', estado);
    fixture.detectChanges();
    expect(botones()).toHaveLength(1);
    botones()[0].click();
    expect(configurar).toHaveBeenCalledWith(acceso);
    expect(plugin.llamo('openAppSettings')).toBe(false);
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
