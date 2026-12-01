import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { ConnectionType } from '@capacitor/network';

import { NetworkService } from '../../services/network.service';
import { DURACION_EN_LINEA_MS, EstadoRedComponent } from './estado-red.component';

// Permite cambiar la conexión a mano, sin depender de la red de la computadora
class NetworkServiceFalso {
  conectado = signal(true);
  tipoConexion = signal<ConnectionType>('wifi');
}

describe('EstadoRedComponent', () => {
  let fixture: ComponentFixture<EstadoRedComponent>;
  let red: NetworkServiceFalso;

  const banner = () => fixture.nativeElement.querySelector('.network-status') as HTMLElement | null;

  // Cambia la conexión y actualiza la pantalla, como cuando llega el aviso del plugin
  const cambiarRed = (conectado: boolean, tipo: ConnectionType) => {
    red.conectado.set(conectado);
    red.tipoConexion.set(tipo);
    fixture.detectChanges();
  };

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      declarations: [EstadoRedComponent],
      providers: [{ provide: NetworkService, useClass: NetworkServiceFalso }],
    });
    red = TestBed.inject(NetworkService) as unknown as NetworkServiceFalso;
    fixture = TestBed.createComponent(EstadoRedComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('no muestra nada si la app abre con internet', () => {
    expect(banner()).toBeNull();
  });

  it('muestra "Sin conexión" fijo mientras no hay red', () => {
    cambiarRed(false, 'none');
    vi.advanceTimersByTime(DURACION_EN_LINEA_MS * 2);
    fixture.detectChanges();

    expect(banner()?.textContent?.trim()).toBe('Sin conexión');
    expect(banner()?.classList).toContain('offline');
  });

  it('al reconectar muestra "En línea" un momento y luego se oculta', () => {
    cambiarRed(false, 'none');
    cambiarRed(true, 'cellular');

    expect(banner()?.textContent?.trim()).toBe('En línea · Datos móviles');
    expect(banner()?.classList).not.toContain('offline');

    vi.advanceTimersByTime(DURACION_EN_LINEA_MS);
    fixture.detectChanges();

    expect(banner()).toBeNull();
  });

  it('si la red se vuelve a caer antes de ocultarse, "Sin conexión" queda fijo', () => {
    cambiarRed(false, 'none');
    cambiarRed(true, 'wifi');
    vi.advanceTimersByTime(DURACION_EN_LINEA_MS / 2);
    cambiarRed(false, 'none');
    vi.advanceTimersByTime(DURACION_EN_LINEA_MS);
    fixture.detectChanges();

    expect(banner()?.textContent?.trim()).toBe('Sin conexión');
  });
});
