import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { ConnectionType } from '@capacitor/network';

import { NetworkService } from '../../services/network.service';
import { SincronizacionService } from '../../services/sincronizacion.service';
import { RedFalsa, proveerRedFalsa } from '../../testing/red-falsa';
import {
  DURACION_EN_LINEA_MS,
  DURACION_SINCRONIZADO_MS,
  EstadoRedComponent,
  MINIMO_EN_LINEA_MS,
} from './estado-red.component';

// Permite simular que el servicio acaba de enviar datos pendientes
class SincronizacionFalsa {
  readonly ultimaSincronizacion = signal<number | null>(null);
}

describe('EstadoRedComponent', () => {
  let fixture: ComponentFixture<EstadoRedComponent>;
  let red: RedFalsa;
  let sincronizacion: SincronizacionFalsa;

  const banner = () => fixture.nativeElement.querySelector('.network-status') as HTMLElement | null;
  const texto = () => banner()?.textContent?.trim();

  // Cambia la conexión y actualiza la pantalla, como cuando llega el aviso del plugin
  const cambiarRed = (conectado: boolean, tipo: ConnectionType) => {
    red.conectado.set(conectado);
    red.tipoConexion.set(tipo);
    fixture.detectChanges();
  };

  const avanzar = (ms: number) => {
    vi.advanceTimersByTime(ms);
    fixture.detectChanges();
  };

  const avisarSincronizacion = () => {
    sincronizacion.ultimaSincronizacion.set(Date.now());
    fixture.detectChanges();
  };

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      declarations: [EstadoRedComponent],
      providers: [
        proveerRedFalsa(),
        { provide: SincronizacionService, useClass: SincronizacionFalsa },
      ],
    });
    red = TestBed.inject(NetworkService) as unknown as RedFalsa;
    sincronizacion = TestBed.inject(SincronizacionService) as unknown as SincronizacionFalsa;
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
    avanzar(DURACION_EN_LINEA_MS * 2);

    expect(texto()).toBe('Sin conexión');
    expect(banner()?.classList).toContain('offline');
  });

  it('al reconectar muestra "En línea" un momento y luego se oculta', () => {
    cambiarRed(false, 'none');
    cambiarRed(true, 'cellular');

    expect(texto()).toBe('En línea · Datos móviles');
    expect(banner()?.classList).not.toContain('offline');

    avanzar(DURACION_EN_LINEA_MS);

    expect(banner()).toBeNull();
  });

  it('si la red se vuelve a caer antes de ocultarse, "Sin conexión" queda fijo', () => {
    cambiarRed(false, 'none');
    cambiarRed(true, 'wifi');
    avanzar(DURACION_EN_LINEA_MS / 2);
    cambiarRed(false, 'none');
    avanzar(DURACION_EN_LINEA_MS);

    expect(texto()).toBe('Sin conexión');
  });

  it('si al reconectar se envían datos pendientes, después de "En línea" avisa que se sincronizaron', () => {
    cambiarRed(false, 'none');
    cambiarRed(true, 'wifi');
    avisarSincronizacion();

    // "En línea" se deja ver un momento antes de cambiar
    expect(texto()).toBe('En línea · WiFi');
    avanzar(MINIMO_EN_LINEA_MS);
    expect(texto()).toBe('Datos sincronizados ✓');

    avanzar(DURACION_SINCRONIZADO_MS);
    expect(banner()).toBeNull();
  });

  it('si los datos se sincronizan con el banner oculto, avisa igual', () => {
    avisarSincronizacion();
    avanzar(0);

    expect(texto()).toBe('Datos sincronizados ✓');

    avanzar(DURACION_SINCRONIZADO_MS);
    expect(banner()).toBeNull();
  });
});
