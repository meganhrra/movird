import { TestBed } from '@angular/core/testing';

import { PARQUEOS } from '../data/parqueos';
import { PluginBluetoothFalso, proveerBluetoothFalso } from '../testing/bluetooth-falso';
import {
  BluetoothService,
  CARACTERISTICA_PARQUEO,
  SERVICIO_MOVIRD,
  TIEMPO_BUSQUEDA_MS,
  TIEMPO_PASO_MS,
  TIEMPO_RECIBIR_MS,
  bytesAParqueo,
  parqueoABytes,
  type TelefonoCercano,
} from './bluetooth.service';

const TELEFONO: TelefonoCercano = { id: '02:00:00:BB:BB:BB', nombre: null, senal: -50 };

describe('BluetoothService', () => {
  let plugin: PluginBluetoothFalso;
  let servicio: BluetoothService;

  beforeEach(() => {
    localStorage.removeItem('movird.permisos');
    plugin = new PluginBluetoothFalso();
    TestBed.configureTestingModule({ providers: [proveerBluetoothFalso(plugin)] });
    servicio = TestBed.inject(BluetoothService);
  });

  afterEach(() => {
    localStorage.removeItem('movird.permisos');
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('deja de buscar y no inicia nuevas operaciones con Bluetooth desactivado en la app', async () => {
    await servicio.buscarCercanos();
    await servicio.cambiarPermiso(false);
    expect(servicio.estado()).toBe('desactivado');
    const llamadas = plugin.llamadas.length;
    await servicio.buscarCercanos();
    await servicio.recibir();
    expect(plugin.llamadas).toHaveLength(llamadas);
    expect(servicio.cercanos()).toEqual([]);
    await servicio.cambiarPermiso(true);
    expect(servicio.permitido()).toBe(true);
  });

  it('el aviso de Bluetooth apagado desaparece al encender el adaptador en el sistema', async () => {
    plugin.encendido = false;
    const solicitar = vi.spyOn(plugin, 'requestPermissions');
    await servicio.cambiarPermiso(true);
    expect(servicio.estado()).toBe('apagado');
    expect(servicio.permitido()).toBe(true);
    plugin.encendido = true;
    await servicio.revisarPermiso();
    expect(servicio.estado()).toBe('inactivo');
    expect(servicio.permitido()).toBe(true);
    expect(solicitar).toHaveBeenCalledOnce();
    plugin.encendido = false;
    await servicio.revisarPermiso();
    expect(servicio.estado()).toBe('apagado');
  });

  it('diferencia el permiso de la app del interruptor general de Bluetooth', async () => {
    plugin.encendido = true;
    plugin.permiso = 'denied';
    await servicio.cambiarPermiso(true);
    expect(servicio.estado()).toBe('sin-permiso');
    expect(servicio.permitido()).toBe(false);
    plugin.permiso = 'granted';
    await servicio.revisarPermiso();
    expect(servicio.estado()).toBe('desactivado');
    expect(servicio.permitido()).toBe(false);
  });

  it('no figura activado hasta que se da el permiso', async () => {
    plugin.permiso = 'prompt';
    await servicio.revisarPermiso();
    expect(servicio.activado()).toBe(false);

    vi.spyOn(plugin, 'requestPermissions').mockImplementation(async () => {
      plugin.permiso = 'granted';
      return plugin.checkPermissions();
    });
    await servicio.cambiarPermiso(true);
    expect(servicio.activado()).toBe(true);
  });

  it('si el sistema retira el permiso, deja de figurar activado y se vuelve a pedir', async () => {
    await servicio.cambiarPermiso(true);
    plugin.permiso = 'prompt';

    await servicio.revisarPermiso();

    expect(servicio.activado()).toBe(false);
    expect(servicio.permitido()).toBe(true);
  });

  it('en Android un «prompt» después de preguntar es un no, sin quedarse esperando', async () => {
    plugin.permiso = 'prompt';

    await servicio.cambiarPermiso(true);

    expect(servicio.estado()).toBe('sin-permiso');
    expect(servicio.activado()).toBe(false);
  });

  it('en iOS espera la respuesta si el diálogo sigue abierto', async () => {
    plugin.version = null;
    plugin.permiso = 'prompt';
    setTimeout(() => (plugin.permiso = 'granted'), 100);

    await servicio.cambiarPermiso(true);

    expect(servicio.activado()).toBe(true);
  });

  it('en el navegador no está disponible, porque no puede anunciarse', () => {
    const web = new PluginBluetoothFalso();
    web.esNativo = false;
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [proveerBluetoothFalso(web)] });

    expect(TestBed.inject(BluetoothService).disponible).toBe(false);
  });

  describe('el dato que viaja', () => {
    it('envía solo el id del parqueo como texto', () => {
      expect(parqueoABytes(PARQUEOS[2])).toEqual([51]); // "3"
    });

    it('lee el parqueo de vuelta', () => {
      expect(bytesAParqueo(parqueoABytes(PARQUEOS[2]))).toEqual(PARQUEOS[2]);
    });

    it('ignora ids que no existen o datos que no son un número', () => {
      expect(bytesAParqueo([57, 57])).toBeNull(); // "99"
      expect(bytesAParqueo([104, 111, 108, 97])).toBeNull(); // "hola"
      expect(bytesAParqueo([])).toBeNull();
    });
  });

  describe('enviar', () => {
    it('busca teléfonos con MoviRD y los ordena por señal', async () => {
      const buscando = servicio.buscarCercanos();
      expect(servicio.estado()).toBe('preparando');
      await buscando;

      expect(plugin.llamadas).toContainEqual({
        metodo: 'initialize',
        opciones: { mode: 'central', showPowerAlert: false },
      });
      expect(plugin.llamo('startScan')).toBe(true);
      expect(servicio.estado()).toBe('buscando');

      const servicios = [SERVICIO_MOVIRD];
      plugin.emitir('deviceScanned', {
        device: { deviceId: 'A', name: null, rssi: -80, serviceUuids: servicios },
      });
      plugin.emitir('deviceScanned', {
        device: { deviceId: 'B', name: 'Tablet', rssi: -40, serviceUuids: servicios },
      });
      // Si el mismo teléfono aparece otra vez, se actualiza y no se repite
      plugin.emitir('deviceScanned', {
        device: { deviceId: 'A', name: null, rssi: -60, serviceUuids: servicios },
      });

      expect(servicio.cercanos().map((t) => t.id)).toEqual(['B', 'A']);
    });

    it('ignora los dispositivos que no anuncian el servicio de MoviRD', async () => {
      await servicio.buscarCercanos();

      plugin.emitir('deviceScanned', { device: { deviceId: 'R', name: 'Reloj', rssi: -40 } });
      plugin.emitir('deviceScanned', {
        device: {
          deviceId: 'S',
          name: 'Bocina',
          rssi: -45,
          serviceUuids: ['0000180d-0000-1000-8000-00805f9b34fb'],
        },
      });
      plugin.emitir('deviceScanned', {
        device: {
          deviceId: 'M',
          name: null,
          rssi: -50,
          serviceUuids: [SERVICIO_MOVIRD.toUpperCase()],
        },
      });

      expect(servicio.cercanos().map((t) => t.id)).toEqual(['M']);
    });

    it('deja de buscar pasado el tiempo de búsqueda', async () => {
      vi.useFakeTimers();
      await servicio.buscarCercanos();

      await vi.advanceTimersByTimeAsync(TIEMPO_BUSQUEDA_MS);

      expect(servicio.estado()).toBe('busqueda-terminada');
      expect(plugin.llamo('stopScan')).toBe(true);
    });

    it('se conecta, descubre los servicios, escribe el id y se desconecta', async () => {
      await servicio.buscarCercanos();
      await servicio.enviarParqueo(TELEFONO, PARQUEOS[0]);

      const metodos = plugin.llamadas.map((l) => l.metodo);
      const desdeConectar = metodos.slice(metodos.indexOf('connect'));
      expect(desdeConectar).toEqual([
        'connect',
        'discoverServices',
        'writeCharacteristic',
        'disconnect',
      ]);
      expect(plugin.llamadas).toContainEqual({
        metodo: 'writeCharacteristic',
        opciones: {
          deviceId: TELEFONO.id,
          service: SERVICIO_MOVIRD,
          characteristic: CARACTERISTICA_PARQUEO,
          value: [49], // "1"
          type: 'withResponse',
        },
      });
      expect(servicio.estado()).toBe('enviado');
    });

    it('un segundo toque mientras se envía no empieza otro envío', async () => {
      await servicio.buscarCercanos();
      const seguir = plugin.pausarProxima('connect');

      const primero = servicio.enviarParqueo(TELEFONO, PARQUEOS[0]);
      await servicio.enviarParqueo(TELEFONO, PARQUEOS[0]);
      seguir();
      await primero;

      expect(plugin.llamadas.filter((l) => l.metodo === 'connect')).toHaveLength(1);
      expect(servicio.estado()).toBe('enviado');
    });

    it('un envío que se quedó colgado no corta la conexión del siguiente', async () => {
      vi.useFakeTimers();
      const otro: TelefonoCercano = { id: '03:00:00:BB:BB:BB', nombre: null, senal: -60 };
      await servicio.buscarCercanos();

      // El primero nunca conecta y se le acaba el tiempo mientras el segundo se conecta
      plugin.pausarProxima('connect');
      const primero = servicio.enviarParqueo(TELEFONO, PARQUEOS[0]);
      await vi.advanceTimersByTimeAsync(TIEMPO_PASO_MS / 2);
      await servicio.detener();
      await servicio.buscarCercanos();
      const seguir = plugin.pausarProxima('connect');
      const segundo = servicio.enviarParqueo(otro, PARQUEOS[0]);

      await vi.advanceTimersByTimeAsync(TIEMPO_PASO_MS / 2);
      await primero;
      const cortados = plugin.llamadas
        .filter((l) => l.metodo === 'disconnect')
        .map((l) => (l.opciones as { deviceId: string }).deviceId);
      expect(cortados).not.toContain(otro.id);

      seguir();
      await segundo;
      expect(servicio.estado()).toBe('enviado');
    });

    it('después de un error hay que volver a buscar para enviar', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      plugin.pausarProxima('connect');
      vi.useFakeTimers();
      await servicio.buscarCercanos();
      const primero = servicio.enviarParqueo(TELEFONO, PARQUEOS[0]);
      await vi.advanceTimersByTimeAsync(TIEMPO_PASO_MS);
      await primero;
      expect(servicio.estado()).toBe('error');

      await servicio.enviarParqueo(TELEFONO, PARQUEOS[0]);

      expect(plugin.llamadas.filter((l) => l.metodo === 'connect')).toHaveLength(1);
    });

    it('no se queda esperando si la conexión nunca responde', async () => {
      const avisos = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      vi.useFakeTimers();
      // Nunca se deja seguir, como el plugin real cuando la conexión se cae
      plugin.pausarProxima('connect');
      await servicio.buscarCercanos();

      const envio = servicio.enviarParqueo(TELEFONO, PARQUEOS[0]);
      await vi.advanceTimersByTimeAsync(TIEMPO_PASO_MS);
      await envio;

      expect(servicio.estado()).toBe('error');
      expect(avisos).toHaveBeenCalledWith('Bluetooth:', 'Tiempo agotado');
      expect(plugin.llamo('writeCharacteristic')).toBe(false);
      expect(plugin.llamo('disconnect')).toBe(true);
    });
  });

  describe('recibir', () => {
    it('monta el servidor GATT y se anuncia sin nombre', async () => {
      await servicio.recibir();

      expect(plugin.llamadas).toContainEqual({
        metodo: 'initialize',
        opciones: { mode: 'peripheral', showPowerAlert: false },
      });
      expect(plugin.llamadas).toContainEqual({
        metodo: 'startAdvertising',
        opciones: { services: [SERVICIO_MOVIRD], includeName: false },
      });
      expect(servicio.estado()).toBe('esperando');
    });

    it('si se sale mientras se prepara, no se queda anunciando', async () => {
      const seguir = plugin.pausarProxima('addGattService');

      const recibiendo = servicio.recibir();
      await new Promise((resolver) => setTimeout(resolver));
      const salir = servicio.detener();
      seguir();
      await Promise.all([recibiendo, salir]);

      expect(plugin.llamo('startAdvertising')).toBe(false);
      expect(plugin.llamo('removeGattService')).toBe(true);
      expect(servicio.estado()).toBe('inactivo');
    });

    it('al recibir un parqueo válido lo guarda y deja de anunciarse', async () => {
      await servicio.recibir();

      plugin.emitir('gattCharacteristicWriteRequest', {
        deviceId: 'A',
        service: SERVICIO_MOVIRD,
        characteristic: CARACTERISTICA_PARQUEO.toUpperCase(),
        value: [50], // "2"
      });

      await vi.waitFor(() => expect(servicio.estado()).toBe('recibido'));
      expect(servicio.recibido()).toEqual(PARQUEOS[1]);
      await vi.waitFor(() => expect(plugin.llamo('removeGattService')).toBe(true));
      expect(plugin.llamo('stopAdvertising')).toBe(true);
    });

    it('ignora lo que no es un parqueo y sigue esperando', async () => {
      await servicio.recibir();

      plugin.emitir('gattCharacteristicWriteRequest', {
        deviceId: 'A',
        service: SERVICIO_MOVIRD,
        characteristic: CARACTERISTICA_PARQUEO,
        value: [57, 57], // "99"
      });

      expect(servicio.estado()).toBe('esperando');
      expect(servicio.recibido()).toBeNull();
    });

    it('deja de anunciarse si nadie envía nada a tiempo', async () => {
      vi.useFakeTimers();
      await servicio.recibir();

      await vi.advanceTimersByTimeAsync(TIEMPO_RECIBIR_MS);

      expect(servicio.estado()).toBe('tiempo-agotado');
      expect(plugin.llamo('stopAdvertising')).toBe(true);
    });

    it('si el teléfono no puede anunciarse, lo dice', async () => {
      plugin.errorAlAnunciar = new Error('Bluetooth advertiser not available');

      await servicio.recibir();

      expect(servicio.estado()).toBe('no-compatible');
    });

    it('si falta el permiso para anunciarse, lo dice', async () => {
      plugin.errorAlAnunciar = new Error('Permission denied: BLUETOOTH_ADVERTISE');

      await servicio.recibir();

      expect(servicio.estado()).toBe('sin-permiso');
      await vi.waitFor(() => expect(plugin.llamo('removeGattService')).toBe(true));
    });
  });

  describe('estados del Bluetooth', () => {
    it('avisa si el Bluetooth está apagado', async () => {
      plugin.encendido = false;

      await servicio.recibir();

      expect(servicio.estado()).toBe('apagado');
      expect(plugin.llamo('startAdvertising')).toBe(false);
    });

    it('entiende el aviso de Bluetooth apagado de iOS', async () => {
      plugin.errorAlAnunciar = new Error('Bluetooth is not powered on');

      await servicio.recibir();

      expect(servicio.estado()).toBe('apagado');
    });

    it('comprueba el permiso antes de preparar el Bluetooth', async () => {
      // En iOS, sin permiso el Bluetooth se ve como apagado
      plugin.permiso = 'denied';
      plugin.encendido = false;
      const pedir = vi.spyOn(plugin, 'requestPermissions');

      await servicio.recibir();

      expect(servicio.estado()).toBe('sin-permiso');
      expect(pedir).not.toHaveBeenCalled();
      expect(plugin.llamo('initialize')).toBe(false);
    });

    it('pide el permiso al empezar a compartir, si nunca se pidió', async () => {
      plugin.permiso = 'prompt';
      const pedir = vi.spyOn(plugin, 'requestPermissions').mockImplementation(async () => {
        plugin.permiso = 'granted';
        return { bluetooth: 'granted', location: 'prompt' };
      });

      await servicio.buscarCercanos();

      expect(pedir).toHaveBeenCalledOnce();
      expect(plugin.llamo('startScan')).toBe(true);
      expect(servicio.activado()).toBe(true);
    });

    it('si al pedirlo lo niegan, avisa y no busca', async () => {
      plugin.permiso = 'prompt';
      vi.spyOn(plugin, 'requestPermissions').mockImplementation(async () => {
        plugin.permiso = 'denied';
        return { bluetooth: 'denied', location: 'prompt' };
      });

      await servicio.buscarCercanos();

      expect(servicio.estado()).toBe('sin-permiso');
      expect(plugin.llamo('startScan')).toBe(false);
    });

    it('avisa si no dieron el permiso', async () => {
      plugin.permiso = 'denied';

      await servicio.buscarCercanos();

      expect(servicio.estado()).toBe('sin-permiso');
      expect(plugin.llamo('startScan')).toBe(false);
    });

    it('en Android 11 o anterior pide encender la ubicación para buscar', async () => {
      plugin.version = 30;
      plugin.ubicacionEncendida = false;

      await servicio.buscarCercanos();

      expect(servicio.estado()).toBe('ubicacion-apagada');
      expect(plugin.llamo('startScan')).toBe(false);
    });

    it('desde Android 12 busca aunque la ubicación esté apagada', async () => {
      plugin.ubicacionEncendida = false;

      await servicio.buscarCercanos();

      expect(servicio.estado()).toBe('buscando');
    });

    it('para recibir no hace falta la ubicación, ni en Android 11', async () => {
      plugin.version = 30;
      plugin.ubicacionEncendida = false;

      await servicio.recibir();

      expect(servicio.estado()).toBe('esperando');
    });

    it('si apagan el Bluetooth a mitad de camino, se detiene y avisa', async () => {
      await servicio.recibir();

      plugin.emitir('adapterStateChanged', { enabled: false });

      expect(servicio.estado()).toBe('apagado');
      await vi.waitFor(() => expect(plugin.llamo('stopAdvertising')).toBe(true));
    });

    it('una limpieza lenta no deshace lo que se empezó después', async () => {
      await servicio.recibir();

      // Salir de Recibir y volver a entrar mientras la primera limpieza todavía tarda
      const seguir = plugin.pausarProxima('stopAdvertising');
      const salir = servicio.detener();
      await new Promise((resolver) => setTimeout(resolver));
      const otraVez = servicio.recibir();
      await new Promise((resolver) => setTimeout(resolver));
      seguir();
      await Promise.all([salir, otraVez]);

      const metodos = plugin.llamadas.map((l) => l.metodo);
      expect(metodos.lastIndexOf('removeGattService')).toBeLessThan(
        metodos.lastIndexOf('addGattService'),
      );
      expect(servicio.estado()).toBe('esperando');
    });

    it('detener() suelta todo y no deja escuchas', async () => {
      await servicio.recibir();

      await servicio.detener();

      expect(servicio.estado()).toBe('inactivo');
      expect(plugin.cantidadDeEscuchas()).toBe(0);
      expect(plugin.llamo('removeGattService')).toBe(true);
    });
  });
});
