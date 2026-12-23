import { TestBed } from '@angular/core/testing';

import {
  PluginUbicacionFalso,
  lecturaDePrueba,
  proveerPluginUbicacionFalso,
} from '../testing/ubicacion-falsa';
import { AL_VOLVER_A_LA_APP, UbicacionService, estadoPorError } from './ubicacion.service';

// Deja correr lo que el servicio hace en fila con el plugin
const terminar = () => new Promise((resolver) => setTimeout(resolver));

const SIN_PERMISO = { code: 'OS-PLUG-GLOC-0003' };
const TIEMPO_AGOTADO = { code: 'OS-PLUG-GLOC-0010' };
const APAGADA = { code: 'OS-PLUG-GLOC-0017' };

describe('estadoPorError', () => {
  it.each([
    ['OS-PLUG-GLOC-0003', 'sin-permiso'],
    ['OS-PLUG-GLOC-0008', 'sin-permiso'],
    ['OS-PLUG-GLOC-0007', 'apagada'],
    ['OS-PLUG-GLOC-0009', 'apagada'],
    ['OS-PLUG-GLOC-0017', 'apagada'],
    ['OS-PLUG-GLOC-0010', 'sin-senal'],
    ['OS-PLUG-GLOC-0002', 'error'],
    ['OS-PLUG-GLOC-0018', 'error'],
  ])('en el teléfono, %s es %s', (code, estado) => {
    expect(estadoPorError({ code })).toBe(estado);
  });

  it.each([
    [1, 'sin-permiso'],
    [2, 'sin-senal'],
    [3, 'sin-senal'],
  ])('en el navegador, el código %s es %s', (code, estado) => {
    expect(estadoPorError({ code })).toBe(estado);
  });

  it('un error sin código es un error', () => {
    expect(estadoPorError(new Error('falló'))).toBe('error');
    expect(estadoPorError(null)).toBe('error');
  });
});

describe('UbicacionService', () => {
  let plugin: PluginUbicacionFalso;
  let servicio: UbicacionService;
  let volverALaApp: () => void;

  beforeEach(() => {
    localStorage.removeItem('movird.permisos');
    plugin = new PluginUbicacionFalso();
    TestBed.configureTestingModule({
      providers: [
        proveerPluginUbicacionFalso(plugin),
        {
          provide: AL_VOLVER_A_LA_APP,
          useValue: async (alVolver: () => void) => {
            volverALaApp = alVolver;
            return { remove: async () => undefined };
          },
        },
      ],
    });
    servicio = TestBed.inject(UbicacionService);
  });

  afterEach(() => localStorage.removeItem('movird.permisos'));

  it('deshabilita las lecturas y el rastreo al apagar el acceso desde Configuración', async () => {
    const dejarDeSeguir = servicio.seguir();
    await terminar();
    await servicio.pedir();
    expect(servicio.posicion()).not.toBeNull();
    await servicio.cambiarPermiso(false);
    expect(servicio.posicion()).toBeNull();
    expect(servicio.estado()).toBe('desactivada');
    expect(plugin.cantidadDeRastreos()).toBe(0);
    const lecturas = plugin.lecturasPedidas.length;
    await servicio.pedir();
    await servicio.revisar();
    expect(plugin.lecturasPedidas).toHaveLength(lecturas);
    await servicio.cambiarPermiso(true);
    await terminar();
    expect(plugin.cantidadDeRastreos()).toBe(1);
    dejarDeSeguir();
  });

  it('no cancela una autorización nativa mientras Inicio comprueba la ubicación', async () => {
    plugin.permiso = 'prompt';
    let resolver!: (value: { location: 'granted'; coarseLocation: 'granted' }) => void;
    Object.assign(plugin, {
      requestPermissions: () =>
        new Promise((resolve) => {
          resolver = resolve;
        }),
    });
    const solicitud = servicio.cambiarPermiso(true);
    await servicio.revisar();
    await servicio.pedir();
    const dejarDeSeguir = servicio.seguir();
    await terminar();
    expect(servicio.permitida()).toBe(true);
    expect(plugin.lecturasPedidas).toHaveLength(0);
    expect(plugin.rastreosAbiertos).toHaveLength(0);
    plugin.permiso = 'granted';
    resolver({ location: 'granted', coarseLocation: 'granted' });
    await solicitud;
    await terminar();
    expect(servicio.permitida()).toBe(true);
    expect(plugin.cantidadDeRastreos()).toBe(1);
    await servicio.revisar();
    expect(servicio.posicion()).not.toBeNull();
    dejarDeSeguir();
  });

  it('empieza sin posición y sin haberla pedido', () => {
    expect(servicio.posicion()).toBeNull();
    expect(servicio.estado()).toBe('inactivo');
    expect(plugin.lecturasPedidas).toHaveLength(0);
  });

  it('si Safari sigue diciendo «prompt» después de permitirla, no pierde la ubicación', async () => {
    await servicio.pedir();
    expect(servicio.estado()).toBe('en-vivo');

    plugin.permiso = 'prompt';
    await servicio.revisar();
    expect(servicio.estado()).toBe('en-vivo');
    expect(servicio.permitida()).toBe(true);

    plugin.permiso = 'denied';
    await servicio.revisar();
    expect(servicio.estado()).toBe('sin-permiso');
  });

  it('fuera de Configuración no solicita una autorización pendiente', async () => {
    plugin.permiso = 'prompt';
    await servicio.pedir();
    const dejarDeSeguir = servicio.seguir();
    await terminar();
    expect(plugin.lecturasPedidas).toHaveLength(0);
    expect(plugin.rastreosAbiertos).toHaveLength(0);
    expect(servicio.permitida()).toBe(false);
    expect(servicio.estado()).toBe('sin-permiso');
    dejarDeSeguir();
  });

  describe('pedir', () => {
    it('busca y después muestra la posición del GPS', async () => {
      plugin.lectura = lecturaDePrueba(19.452, -70.6937, 12, 5000);

      const pedido = servicio.pedir();
      expect(servicio.estado()).toBe('buscando');
      await pedido;

      expect(servicio.estado()).toBe('en-vivo');
      expect(servicio.posicion()).toEqual({
        coordenadas: { lat: 19.452, lng: -70.6937 },
        precision: 12,
        altitud: null,
        velocidad: null,
        rumbo: null,
        hora: 5000,
      });
    });

    it('una velocidad o un rumbo negativos son «no se sabe», no un dato (iPhone)', async () => {
      const { coords } = plugin.lectura;
      plugin.lectura = { ...plugin.lectura, coords: { ...coords, speed: -1, heading: -1 } };
      await servicio.pedir();
      expect(servicio.posicion()).toMatchObject({ velocidad: null, rumbo: null });

      const quieto = { ...coords, speed: 0, heading: 0 };
      plugin.lectura = { ...plugin.lectura, timestamp: Date.now(), coords: quieto };
      await servicio.pedir();
      expect(servicio.posicion()).toMatchObject({ velocidad: 0, rumbo: 0 });
    });

    it('pide la ubicación precisa', async () => {
      await servicio.pedir();

      expect(plugin.lecturasPedidas[0].enableHighAccuracy).toBe(true);
    });

    it('cambia el estado según el error', async () => {
      plugin.errorAlLeer = SIN_PERMISO;

      await servicio.pedir();

      expect(servicio.estado()).toBe('sin-permiso');
    });

    it('conserva la última posición si después falla', async () => {
      await servicio.pedir();
      plugin.errorAlLeer = TIEMPO_AGOTADO;

      await servicio.pedir();

      expect(servicio.estado()).toBe('sin-senal');
      expect(servicio.posicion()?.coordenadas).toEqual({ lat: 19.45003, lng: -70.69638 });
    });
  });

  describe('revisar', () => {
    it('no lee la posición si todavía no hay permiso', async () => {
      plugin.permiso = 'prompt';

      await servicio.revisar();

      expect(plugin.lecturasPedidas).toHaveLength(0);
      expect(servicio.estado()).toBe('sin-permiso');
    });

    it('lee la posición si ya hay permiso', async () => {
      await servicio.revisar();

      expect(servicio.estado()).toBe('en-vivo');
    });

    it('también lee si solo se dio la ubicación aproximada', async () => {
      plugin.soloAproximada = true;

      await servicio.revisar();

      expect(servicio.estado()).toBe('en-vivo');
    });

    it('avisa si el permiso se negó, sin volver a pedirlo', async () => {
      plugin.permiso = 'denied';

      await servicio.revisar();

      expect(plugin.lecturasPedidas).toHaveLength(0);
      expect(servicio.estado()).toBe('sin-permiso');
    });

    it('avisa si la ubicación del teléfono está apagada', async () => {
      plugin.errorAlRevisar = { code: 'OS-PLUG-GLOC-0007' };

      await servicio.revisar();

      expect(servicio.estado()).toBe('apagada');
    });

    it('no muestra un error si el navegador no puede revisar el permiso', async () => {
      plugin.errorAlRevisar = { code: 'UNAVAILABLE' };

      await servicio.revisar();

      expect(servicio.estado()).toBe('inactivo');
    });
  });

  describe('seguir', () => {
    it('abre un rastreo al ritmo pedido', async () => {
      servicio.seguir(2000);
      await terminar();

      expect(plugin.cantidadDeRastreos()).toBe(1);
      expect(plugin.rastreosAbiertos[0]).toEqual(
        expect.objectContaining({ interval: 2000, minimumUpdateInterval: 2000, maximumAge: 0 }),
      );
    });

    it('muestra cada lectura y los errores del rastreo', async () => {
      servicio.seguir();
      await terminar();
      expect(servicio.estado()).toBe('buscando');

      plugin.emitir(lecturaDePrueba(19.45, -70.69, 8, 1000));
      expect(servicio.estado()).toBe('en-vivo');

      plugin.emitir(null, TIEMPO_AGOTADO);
      expect(servicio.estado()).toBe('sin-senal');
      expect(servicio.posicion()?.coordenadas).toEqual({ lat: 19.45, lng: -70.69 });

      plugin.emitir(lecturaDePrueba(19.451, -70.69, 8, 3000));
      expect(servicio.estado()).toBe('en-vivo');
      expect(servicio.posicion()?.coordenadas.lat).toBe(19.451);
    });

    it('dos pantallas comparten un solo rastreo y cada una detiene solo lo suyo', async () => {
      const detenerMapa = servicio.seguir();
      const detenerHoja = servicio.seguir();
      await terminar();
      expect(plugin.rastreosAbiertos).toHaveLength(1);

      detenerHoja();
      detenerHoja();
      await terminar();
      expect(plugin.cantidadDeRastreos()).toBe(1);

      detenerMapa();
      await terminar();
      expect(plugin.cantidadDeRastreos()).toBe(0);
    });

    it('usa el ritmo más rápido y vuelve al otro cuando ese termina', async () => {
      servicio.seguir(5000);
      const detenerSiguiendo = servicio.seguir(2000);
      await terminar();
      expect(plugin.cantidadDeRastreos()).toBe(1);
      expect(plugin.rastreosAbiertos.at(-1)?.interval).toBe(2000);

      detenerSiguiendo();
      await terminar();

      expect(plugin.cantidadDeRastreos()).toBe(1);
      expect(plugin.rastreosAbiertos.at(-1)?.interval).toBe(5000);
    });

    it('ignora lo que llegue de un rastreo ya detenido', async () => {
      const detener = servicio.seguir();
      await terminar();
      detener();
      await terminar();

      plugin.emitirTarde(lecturaDePrueba(19.45, -70.69));

      expect(servicio.posicion()).toBeNull();
    });

    it('una lectura vieja no reemplaza a una más nueva', async () => {
      servicio.seguir();
      await terminar();
      plugin.emitir(lecturaDePrueba(19.46, -70.7, 8, 9000));
      plugin.lectura = lecturaDePrueba(19.45, -70.69, 8, 4000);

      await servicio.pedir();

      expect(servicio.posicion()?.coordenadas.lat).toBe(19.46);
    });

    it('si se detiene antes de la primera lectura, deja de buscar', async () => {
      const detener = servicio.seguir();
      await terminar();

      detener();

      expect(servicio.estado()).toBe('inactivo');
    });
  });

  it('marca la precisión baja cuando pasa de 50 m', async () => {
    plugin.lectura = lecturaDePrueba(19.45, -70.69, 50);
    await servicio.pedir();
    expect(servicio.precisionBaja()).toBe(false);

    plugin.lectura = lecturaDePrueba(19.45, -70.69, 51, 2000);
    await servicio.pedir();
    expect(servicio.precisionBaja()).toBe(true);
  });

  describe('al volver a la app', () => {
    it('si encendió la ubicación en los ajustes, la lee sin tocar nada', async () => {
      plugin.errorAlLeer = APAGADA;
      await servicio.pedir();
      expect(servicio.estado()).toBe('apagada');

      plugin.errorAlLeer = null;
      volverALaApp();
      await vi.waitFor(() => expect(servicio.estado()).toBe('en-vivo'));
    });

    it('si dio el permiso en los ajustes, queda lista para activarla en MoviRD', async () => {
      plugin.errorAlLeer = SIN_PERMISO;
      await servicio.pedir();
      expect(servicio.estado()).toBe('sin-permiso');

      plugin.errorAlLeer = null;
      plugin.permiso = 'granted';
      volverALaApp();

      await vi.waitFor(() => expect(servicio.estado()).toBe('desactivada'));
    });

    it('si no había ningún problema, no pide nada', async () => {
      volverALaApp();
      await terminar();

      expect(plugin.lecturasPedidas).toHaveLength(0);
    });
  });

  describe('después de un error del rastreo', () => {
    it('«Intentar de nuevo» vuelve a seguirte, no solo lee una vez', async () => {
      servicio.seguir();
      await terminar();
      plugin.emitir(null, TIEMPO_AGOTADO);
      expect(servicio.estado()).toBe('sin-senal');

      await servicio.pedir();
      await terminar();

      expect(servicio.estado()).toBe('en-vivo');
      expect(plugin.rastreosAbiertos).toHaveLength(2);
      expect(plugin.cantidadDeRastreos()).toBe(1);
    });

    it('si no pudo empezar, una lectura correcta lo abre', async () => {
      plugin.errorAlRastrear = APAGADA;
      servicio.seguir();
      await terminar();
      expect(plugin.cantidadDeRastreos()).toBe(0);

      plugin.errorAlRastrear = null;
      await servicio.pedir();
      await terminar();

      expect(plugin.cantidadDeRastreos()).toBe(1);
    });

    it('sin error, una lectura suelta no toca el rastreo', async () => {
      servicio.seguir();
      await terminar();

      await servicio.pedir();
      await terminar();

      expect(plugin.rastreosAbiertos).toHaveLength(1);
    });
  });
});
