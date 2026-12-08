import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ActionSheetController, ModalController, ToastController } from '@ionic/angular/lazy';

import { PARQUEOS } from '../../data/parqueos';
import { MENSAJE_SIN_CONEXION } from '../../services/sincronizacion.service';
import { NetworkService } from '../../services/network.service';
import { proveerAlmacenamientoFalso } from '../../testing/almacenamiento-falso';
import { iconosSinOcultar } from '../../testing/accesibilidad';
import { PluginBluetoothFalso, proveerBluetoothFalso } from '../../testing/bluetooth-falso';
import { RedFalsa, proveerRedFalsa } from '../../testing/red-falsa';
import { TarjetaParqueoComponent } from './tarjeta-parqueo.component';

describe('TarjetaParqueoComponent', () => {
  let fixture: ComponentFixture<TarjetaParqueoComponent>;
  let red: RedFalsa;
  const crearAviso = vi.fn();

  beforeEach(() => {
    crearAviso.mockReset().mockResolvedValue({ present: async () => undefined });
    TestBed.configureTestingModule({
      imports: [TarjetaParqueoComponent],
      providers: [
        provideRouter([]),
        proveerAlmacenamientoFalso(),
        proveerRedFalsa(),
        // Servidor simulado: las pruebas nunca envían datos a Firebase
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ToastController, useValue: { create: crearAviso } },
      ],
    });
    TestBed.overrideProvider(ModalController, { useValue: { create: vi.fn() } });
    red = TestBed.inject(NetworkService) as unknown as RedFalsa;
    fixture = TestBed.createComponent(TarjetaParqueoComponent);
    // Parqueo Las Carreras: no es favorito de demostración
    fixture.componentRef.setInput('parqueo', PARQUEOS[3]);
    fixture.detectChanges();
  });

  it('con internet confirma que se guardó en favoritos', async () => {
    await fixture.componentInstance.cambiarFavorito();

    expect(crearAviso).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Guardado en favoritos' }),
    );
  });

  it('sin conexión avisa que los datos se guardan en el teléfono', async () => {
    red.conectado.set(false);

    await fixture.componentInstance.cambiarFavorito();

    expect(crearAviso).toHaveBeenCalledWith(
      expect.objectContaining({ message: MENSAJE_SIN_CONEXION }),
    );
  });

  it('si la pantalla tiene un botón flotante, el aviso sale encima de él', async () => {
    fixture.componentRef.setInput('anclaAviso', 'fab-cerca-de-mi');

    await fixture.componentInstance.cambiarFavorito();

    expect(crearAviso).toHaveBeenCalledWith(
      expect.objectContaining({ positionAnchor: 'fab-cerca-de-mi' }),
    );
  });

  it('los íconos no se anuncian como imágenes sin nombre', () => {
    expect(iconosSinOcultar(fixture.nativeElement)).toEqual([]);
  });
});

describe('TarjetaParqueoComponent · hoja de opciones', () => {
  const crearHoja = vi.fn();

  function abrirHoja(esNativo: boolean) {
    vi.useFakeTimers();
    crearHoja.mockReset().mockResolvedValue({ present: async () => undefined });
    const plugin = new PluginBluetoothFalso();
    plugin.esNativo = esNativo;
    TestBed.configureTestingModule({
      imports: [TarjetaParqueoComponent],
      providers: [
        provideRouter([]),
        proveerAlmacenamientoFalso(),
        proveerRedFalsa(),
        proveerBluetoothFalso(plugin),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActionSheetController, useValue: { create: crearHoja } },
      ],
    });
    TestBed.overrideProvider(ModalController, { useValue: { create: vi.fn() } });
    const fixture = TestBed.createComponent(TarjetaParqueoComponent);
    fixture.componentRef.setInput('parqueo', PARQUEOS[0]);
    fixture.detectChanges();

    // Pulsación larga: el dedo se queda quieto medio segundo
    fixture.componentInstance.iniciarPulsacion({ clientX: 10, clientY: 10 } as PointerEvent);
    vi.advanceTimersByTime(500);
  }

  function textosDeLaHoja(): string[] {
    const { buttons } = crearHoja.mock.calls[0][0] as { buttons: { text: string }[] };
    return buttons.map((b) => b.text);
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it('en el teléfono ofrece enviar a un teléfono cercano', () => {
    abrirHoja(true);

    expect(textosDeLaHoja()).toContain('Enviar a un teléfono cercano');
  });

  it('en el navegador no ofrece enviar por Bluetooth', () => {
    abrirHoja(false);

    expect(textosDeLaHoja()).not.toContain('Enviar a un teléfono cercano');
  });
});
