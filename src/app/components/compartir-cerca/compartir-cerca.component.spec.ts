import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ModalController } from '@ionic/angular/lazy';

import { PARQUEOS } from '../../data/parqueos';
import { BluetoothService, SERVICIO_MOVIRD } from '../../services/bluetooth.service';
import { PluginBluetoothFalso, proveerBluetoothFalso } from '../../testing/bluetooth-falso';
import { iconosSinOcultar, titulosQueSaltan } from '../../testing/accesibilidad';
import { CompartirCercaComponent } from './compartir-cerca.component';

describe('CompartirCercaComponent', () => {
  let plugin: PluginBluetoothFalso;
  let fixture: ComponentFixture<CompartirCercaComponent>;
  const cerrarVentana = vi.fn();

  async function abrir() {
    fixture = TestBed.createComponent(CompartirCercaComponent);
    fixture.componentRef.setInput('parqueo', PARQUEOS[0]);
    fixture.detectChanges();
    await vi.waitFor(() => expect(plugin.llamo('startScan')).toBe(true));
    fixture.detectChanges();
  }

  function texto(): string {
    return fixture.nativeElement.textContent;
  }

  beforeEach(() => {
    plugin = new PluginBluetoothFalso();
    cerrarVentana.mockReset();
    TestBed.configureTestingModule({
      imports: [CompartirCercaComponent],
      providers: [proveerBluetoothFalso(plugin)],
    });
    // IonicModule trae su propio ModalController; se reemplaza para no abrir ventanas reales
    TestBed.overrideProvider(ModalController, { useValue: { dismiss: cerrarVentana } });
  });

  it('al abrirse busca teléfonos y muestra los que encuentra', async () => {
    await abrir();

    plugin.emitir('deviceScanned', {
      device: { deviceId: 'A', name: 'Tablet MoviRD', rssi: -50, serviceUuids: [SERVICIO_MOVIRD] },
    });
    fixture.detectChanges();

    expect(texto()).toContain('Buscando teléfonos cercanos');
    expect(texto()).toContain('Tablet MoviRD');
    expect(texto()).toContain('Muy cerca');
  });

  it('al tocar un teléfono le envía el parqueo', async () => {
    await abrir();
    plugin.emitir('deviceScanned', {
      device: { deviceId: 'A', name: null, rssi: -70, serviceUuids: [SERVICIO_MOVIRD] },
    });
    fixture.detectChanges();

    fixture.nativeElement.querySelector('.telefonos ion-item').click();
    await vi.waitFor(() => expect(TestBed.inject(BluetoothService).estado()).toBe('enviado'));
    fixture.detectChanges();

    expect(plugin.llamo('writeCharacteristic')).toBe(true);
    expect(texto()).toContain('¡Listo! Se envió el parqueo');
  });

  it('si el Bluetooth está apagado lo explica', async () => {
    plugin.encendido = false;
    fixture = TestBed.createComponent(CompartirCercaComponent);
    fixture.componentRef.setInput('parqueo', PARQUEOS[0]);
    fixture.detectChanges();
    await vi.waitFor(() => expect(TestBed.inject(BluetoothService).estado()).toBe('apagado'));
    fixture.detectChanges();

    expect(texto()).toContain('El Bluetooth está apagado');
  });

  it('al cerrarse deja de buscar', async () => {
    await abrir();

    fixture.destroy();

    expect(TestBed.inject(BluetoothService).estado()).toBe('inactivo');
    await vi.waitFor(() =>
      expect(plugin.llamadas.filter((l) => l.metodo === 'stopScan').length).toBeGreaterThan(1),
    );
  });

  it('el botón de cerrar cierra la ventana', async () => {
    await abrir();

    fixture.nativeElement.querySelector('ion-toolbar .cerrar').click();

    expect(cerrarVentana).toHaveBeenCalled();
  });

  it('los íconos no se anuncian como imágenes sin nombre', async () => {
    await abrir();
    plugin.emitir('deviceScanned', {
      device: { deviceId: 'A', name: 'Tablet', rssi: -50, serviceUuids: [SERVICIO_MOVIRD] },
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.telefonos ion-item')).not.toBeNull();
    expect(iconosSinOcultar(fixture.nativeElement)).toEqual([]);
  });

  it('los títulos no saltan de nivel, ni buscando ni después de enviar', async () => {
    await abrir();
    plugin.emitir('deviceScanned', {
      device: { deviceId: 'A', name: 'Tablet', rssi: -50, serviceUuids: [SERVICIO_MOVIRD] },
    });
    fixture.detectChanges();
    expect(titulosQueSaltan(fixture.nativeElement, 2)).toEqual([]);

    fixture.nativeElement.querySelector('.telefonos ion-item').click();
    await vi.waitFor(() => expect(TestBed.inject(BluetoothService).estado()).toBe('enviado'));
    fixture.detectChanges();
    expect(titulosQueSaltan(fixture.nativeElement, 2)).toEqual([]);
  });

  it('la señal se ve en barras: más cerca, más barras encendidas', async () => {
    await abrir();
    for (const [deviceId, rssi] of [
      ['A', -50],
      ['B', -72],
      ['C', -90],
    ] as const) {
      plugin.emitir('deviceScanned', {
        device: { deviceId, name: deviceId, rssi, serviceUuids: [SERVICIO_MOVIRD] },
      });
    }
    fixture.detectChanges();

    const filas = Array.from(
      fixture.nativeElement.querySelectorAll('.telefonos ion-item'),
    ) as HTMLElement[];
    expect(filas.map((f) => f.querySelector('.senal')?.getAttribute('data-barras'))).toEqual([
      '3',
      '2',
      '1',
    ]);
    expect(filas.map((f) => f.querySelector('.cercania')?.textContent?.trim())).toEqual([
      'Muy cerca',
      'Cerca',
      'Un poco lejos',
    ]);
  });

  it('después de enviar, «Enviar a otro teléfono» vuelve a buscar', async () => {
    await abrir();
    plugin.emitir('deviceScanned', {
      device: { deviceId: 'A', name: 'Tablet', rssi: -50, serviceUuids: [SERVICIO_MOVIRD] },
    });
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.telefonos ion-item').click();
    await vi.waitFor(() => expect(TestBed.inject(BluetoothService).estado()).toBe('enviado'));
    fixture.detectChanges();

    const botones = Array.from(
      fixture.nativeElement.querySelectorAll('.listo ion-button'),
    ) as HTMLElement[];
    expect(botones.map((b) => b.textContent?.trim())).toEqual(['Listo', 'Enviar a otro teléfono']);

    botones[1].click();
    await vi.waitFor(() => expect(TestBed.inject(BluetoothService).estado()).toBe('buscando'));
  });
});
