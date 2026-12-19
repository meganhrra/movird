import { TestBed } from '@angular/core/testing';
import type { AccelListenerEvent } from '@capacitor/motion';

import { MovimientoService, PLUGIN_MOVIMIENTO, type PluginMovimiento } from './movimiento.service';

describe('MovimientoService', () => {
  let avisarMovimiento: (evento: AccelListenerEvent) => void;
  let quitarListener: () => Promise<void>;

  beforeEach(() => {
    // Plugin simulado para realizar pruebas sin utilizar el acelerómetro real.
    const pluginFalso: PluginMovimiento = {
      escuchar: async (listener) => {
        avisarMovimiento = listener;
        return { remove: quitarListener };
      },
    };

    quitarListener = vi.fn(async (): Promise<void> => {});

    TestBed.configureTestingModule({
      providers: [{ provide: PLUGIN_MOVIMIENTO, useValue: pluginFalso }],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('activa el acelerómetro al iniciar', async () => {
    const servicio = TestBed.inject(MovimientoService);

    await servicio.iniciar();

    expect(servicio.activo()).toBe(true);
  });

  it('elimina el listener al detener el acelerómetro', async () => {
    const servicio = TestBed.inject(MovimientoService);

    await servicio.iniciar();
    await servicio.detener();

    expect(quitarListener).toHaveBeenCalled();
    expect(servicio.activo()).toBe(false);
  });

  it('actualiza las lecturas de los tres ejes', async () => {
    const servicio = TestBed.inject(MovimientoService);

    await servicio.iniciar();

    avisarMovimiento({
      acceleration: { x: 1, y: 2, z: 3 },
      accelerationIncludingGravity: { x: 4, y: 5, z: 6 },
      rotationRate: { alpha: 0, beta: 0, gamma: 0 },
      interval: 16,
    });

    expect(servicio.lectura()).toEqual({ x: 4, y: 5, z: 6 });
  });

  it('detecta una sacudida después de dos movimientos bruscos', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-19T12:00:00'));

    const servicio = TestBed.inject(MovimientoService);

    await servicio.iniciar();

    const movimientoBrusco: AccelListenerEvent = {
      acceleration: { x: 0, y: 0, z: 0 },
      accelerationIncludingGravity: { x: 21, y: 0, z: 0 },
      rotationRate: { alpha: 0, beta: 0, gamma: 0 },
      interval: 16,
    };

    const reposo: AccelListenerEvent = {
      acceleration: { x: 0, y: 0, z: 0 },
      accelerationIncludingGravity: { x: 0, y: 0, z: 9.8 },
      rotationRate: { alpha: 0, beta: 0, gamma: 0 },
      interval: 16,
    };

    // Primer movimiento brusco.
    avisarMovimiento(movimientoBrusco);
    avisarMovimiento(reposo);

    // Espera para respetar el intervalo mínimo entre movimientos.
    vi.advanceTimersByTime(400);

    // Segundo movimiento brusco.
    avisarMovimiento(movimientoBrusco);

    expect(servicio.sacudida()).toBe(true);

    // Comprueba que la señal se desactiva después de un segundo.
    vi.advanceTimersByTime(1000);

    expect(servicio.sacudida()).toBe(false);
  });
});
