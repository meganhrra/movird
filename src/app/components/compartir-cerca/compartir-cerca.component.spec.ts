import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ModalController } from '@ionic/angular/lazy';

import { PARQUEOS } from '../../data/parqueos';
import { BluetoothService, SERVICIO_MOVIRD } from '../../services/bluetooth.service';
import { PluginBluetoothFalso, proveerBluetoothFalso } from '../../testing/bluetooth-falso';
import { iconosSinOcultar } from '../../testing/accesibilidad';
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

    fixture.nativeElement.querySelector('ion-toolbar ion-button').click();

    expect(cerrarVentana).toHaveBeenCalled();
  });

  it('los íconos no se anuncian como imágenes sin nombre', async () => {
    await abrir();
    plugin.emitir('deviceScanned', {
      device: { deviceId: 'A', name: 'Tablet', rssi: -50, serviceUuids: [SERVICIO_MOVIRD] },
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('ion-item')).not.toBeNull();
    expect(iconosSinOcultar(fixture.nativeElement)).toEqual([]);
  });
});
