import { TestBed } from '@angular/core/testing';
import type { AccelListenerEvent } from '@capacitor/motion';

import { MovimientoService, PLUGIN_MOVIMIENTO, type PluginMovimiento } from './movimiento.service';

describe('MovimientoService', () => {
  let avisarMovimiento: (evento: AccelListenerEvent) => void;
  let quitarListener: () => Promise<void>;
  let pluginFalso: PluginMovimiento;

  beforeEach(() => {
    // Plugin simulado para realizar pruebas sin utilizar el acelerómetro real.
    pluginFalso = {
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

  it('pide el permiso de movimiento solo al pulsar el control del mapa', async () => {
    pluginFalso.pedirPermiso = vi.fn(async () => 'granted' as const);
    const servicio = TestBed.inject(MovimientoService);

    await servicio.iniciar();
    expect(servicio.activo()).toBe(false);
    expect(pluginFalso.pedirPermiso).not.toHaveBeenCalled();

    await servicio.iniciar(true);
    expect(pluginFalso.pedirPermiso).toHaveBeenCalledOnce();
    expect(servicio.activo()).toBe(true);
    expect(servicio.lectura()).toBeNull();

    await servicio.detener();
    await servicio.iniciar();
    expect(pluginFalso.pedirPermiso).toHaveBeenCalledOnce();
    expect(servicio.activo()).toBe(true);
  });

  it('permite reintentar si el permiso fue denegado', async () => {
    pluginFalso.pedirPermiso = vi
      .fn<NonNullable<PluginMovimiento['pedirPermiso']>>()
      .mockResolvedValueOnce('denied')
      .mockResolvedValueOnce('granted');
    const servicio = TestBed.inject(MovimientoService);

    await servicio.iniciar(true);
    expect(servicio.activo()).toBe(false);
    expect(servicio.permisoPendiente()).toBe(true);
    expect(servicio.error()).not.toBeNull();

    await servicio.iniciar(true);
    expect(servicio.activo()).toBe(true);
    expect(servicio.error()).toBeNull();
  });

  it('no inicia el listener si la pantalla sale mientras se pide el permiso', async () => {
    let resolverPermiso!: (permiso: 'granted' | 'denied') => void;
    pluginFalso.pedirPermiso = () =>
      new Promise((resolver) => {
        resolverPermiso = resolver;
      });
    const escuchar = vi.spyOn(pluginFalso, 'escuchar');
    const servicio = TestBed.inject(MovimientoService);

    const inicio = servicio.iniciar(true);
    await servicio.detener();
    resolverPermiso('granted');
    await inicio;

    expect(escuchar).not.toHaveBeenCalled();
    expect(servicio.activo()).toBe(false);
  });

  it('elimina el listener al detener el acelerómetro', async () => {
    const servicio = TestBed.inject(MovimientoService);

    await servicio.iniciar();
    await servicio.detener();

    expect(quitarListener).toHaveBeenCalled();
    expect(servicio.activo()).toBe(false);
  });

  it('conserva la elección del sensor al cambiar entre mapa y navegación', async () => {
    pluginFalso.pedirPermiso = vi.fn(async () => 'granted' as const);
    const servicio = TestBed.inject(MovimientoService);

    servicio.reanudar();
    expect(servicio.activo()).toBe(false);
    expect(pluginFalso.pedirPermiso).not.toHaveBeenCalled();

    await servicio.activar();
    expect(servicio.activo()).toBe(true);
    await servicio.detener();
    servicio.reanudar();
    await vi.waitFor(() => expect(servicio.activo()).toBe(true));
    expect(pluginFalso.pedirPermiso).toHaveBeenCalledOnce();

    await servicio.desactivar();
    servicio.reanudar();
    expect(servicio.activo()).toBe(false);
    await servicio.activar();
    expect(pluginFalso.pedirPermiso).toHaveBeenCalledTimes(2);
  });

  describe('al volver a abrir la app', () => {
    const permitidoAntes = () =>
      localStorage.setItem('movird.permisos', JSON.stringify({ movimiento: true }));
    const guardado = () => JSON.parse(localStorage.getItem('movird.permisos')!).movimiento;

    it('guarda si la persona lo encendió o lo apagó', async () => {
      const servicio = TestBed.inject(MovimientoService);
      await servicio.activar();
      expect(guardado()).toBe(true);
      await servicio.desactivar();
      expect(guardado()).toBe(false);
    });

    it('en Android el sensor se enciende solo', async () => {
      permitidoAntes();
      const servicio = TestBed.inject(MovimientoService);
      servicio.reanudar();
      await vi.waitFor(() => expect(servicio.activo()).toBe(true));
    });

    it('en el iPhone se enciende solo si todavía recuerda el permiso', async () => {
      permitidoAntes();
      pluginFalso.pedirPermiso = vi.fn(async () => 'granted' as const);
      const servicio = TestBed.inject(MovimientoService);
      servicio.reanudar();
      await vi.waitFor(() => expect(servicio.activo()).toBe(true));
    });

    it('si el iPhone lo olvidó, espera un toque sin mostrar un error', async () => {
      permitidoAntes();
      pluginFalso.pedirPermiso = vi
        .fn<NonNullable<PluginMovimiento['pedirPermiso']>>()
        .mockRejectedValueOnce(new DOMException('Hace falta un toque', 'NotAllowedError'))
        .mockResolvedValueOnce('granted');
      const servicio = TestBed.inject(MovimientoService);

      servicio.reanudar();
      await vi.waitFor(() => expect(servicio.solicitando()).toBe(false));
      expect(servicio.activo()).toBe(false);
      expect(servicio.error()).toBeNull();
      expect(servicio.habilitado()).toBe(true);

      await servicio.activar();
      expect(servicio.activo()).toBe(true);
    });

    it('si el teléfono dice que no, queda apagado', async () => {
      permitidoAntes();
      pluginFalso.pedirPermiso = async () => 'denied';
      const servicio = TestBed.inject(MovimientoService);
      await servicio.activar();
      expect(servicio.habilitado()).toBe(false);
      expect(guardado()).toBe(false);
      expect(servicio.permisoDenegado()).toBe(true);
    });

    it('si dicen que no al entrar al Mapa, también queda apagado', async () => {
      permitidoAntes();
      pluginFalso.pedirPermiso = async () => 'denied';
      const servicio = TestBed.inject(MovimientoService);
      servicio.reanudar();
      await vi.waitFor(() => expect(servicio.habilitado()).toBe(false));
      expect(servicio.activo()).toBe(false);
      expect(guardado()).toBe(false);
    });
  });

  it('vuelve a solicitar el permiso y el consentimiento antes de cada activación', async () => {
    pluginFalso.pedirPermiso = vi.fn(async () => 'granted' as const);
    const escuchar = vi.spyOn(pluginFalso, 'escuchar');
    const servicio = TestBed.inject(MovimientoService);
    const confirmar = vi
      .fn<() => Promise<boolean>>()
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);

    expect(await servicio.activar(true, confirmar)).toBe(true);
    await servicio.desactivar();
    expect(await servicio.activar(true, confirmar)).toBe(false);
    expect(servicio.habilitado()).toBe(false);
    expect(servicio.activo()).toBe(false);
    expect(escuchar).toHaveBeenCalledOnce();
    expect(await servicio.activar(true, confirmar)).toBe(true);
    expect(pluginFalso.pedirPermiso).toHaveBeenCalledTimes(3);
    expect(confirmar).toHaveBeenCalledTimes(3);
    expect(escuchar).toHaveBeenCalledTimes(2);
  });

  it('no abre el sensor cuando se sale de la pantalla durante la confirmación', async () => {
    const servicio = TestBed.inject(MovimientoService);
    let aceptar!: (aceptado: boolean) => void;
    const confirmar = () =>
      new Promise<boolean>((resolver) => {
        aceptar = resolver;
      });
    const escuchar = vi.spyOn(pluginFalso, 'escuchar');
    const activacion = servicio.activar(true, confirmar);
    await servicio.detener();
    aceptar(true);
    expect(await activacion).toBe(false);
    expect(escuchar).not.toHaveBeenCalled();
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

  it('copia las propiedades no enumerables de una lectura de movimiento del navegador', async () => {
    const servicio = TestBed.inject(MovimientoService);
    await servicio.iniciar();
    const lectura = Object.defineProperties(
      {},
      {
        x: { get: () => 3 },
        y: { get: () => -4 },
        z: { get: () => 12 },
      },
    ) as AccelListenerEvent['accelerationIncludingGravity'];
    avisarMovimiento({
      acceleration: { x: 0, y: 0, z: 0 },
      accelerationIncludingGravity: lectura,
      rotationRate: { alpha: 0, beta: 0, gamma: 0 },
      interval: 16,
    });
    expect({ ...servicio.lectura() }).toEqual({ x: 3, y: -4, z: 12 });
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

    // Una sacudida rápida puede producir el segundo pico antes de 300 ms.
    vi.advanceTimersByTime(200);

    // Segundo movimiento brusco.
    avisarMovimiento(movimientoBrusco);

    expect(servicio.sacudida()).toBe(true);
    expect(servicio.sacudidasDetectadas()).toBe(1);

    // Otra sacudida mientras se ve el aviso produce una nueva detección.
    avisarMovimiento(reposo);
    vi.advanceTimersByTime(200);
    avisarMovimiento(movimientoBrusco);
    avisarMovimiento(reposo);
    vi.advanceTimersByTime(200);
    avisarMovimiento(movimientoBrusco);
    expect(servicio.sacudidasDetectadas()).toBe(2);

    vi.advanceTimersByTime(1999);
    expect(servicio.sacudida()).toBe(true);
    vi.advanceTimersByTime(1);

    expect(servicio.sacudida()).toBe(false);
  });
});
