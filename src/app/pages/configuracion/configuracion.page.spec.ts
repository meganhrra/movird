import { signal } from '@angular/core';
import { SesionService } from '../../services/sesion.service';
import { PermisosInicialesService } from '../../services/permisos-iniciales.service';
import { DialogoPermisosService } from '../../services/dialogo-permisos.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AlertController, NavController } from '@ionic/angular/lazy';
import { PluginBluetoothFalso, proveerBluetoothFalso } from '../../testing/bluetooth-falso';
import { PluginUbicacionFalso, proveerPluginUbicacionFalso } from '../../testing/ubicacion-falsa';
import { MovimientoService, PLUGIN_MOVIMIENTO } from '../../services/movimiento.service';
import { UbicacionService } from '../../services/ubicacion.service';
import { BluetoothService } from '../../services/bluetooth.service';
import { PreferenciasPermisosService } from '../../services/preferencias-permisos.service';
import { AparienciaService } from '../../services/apariencia.service';
import { ConfiguracionPage } from './configuracion.page';

describe('ConfiguracionPage', () => {
  let fixture: ComponentFixture<ConfiguracionPage>;
  let gps: PluginUbicacionFalso;
  let bluetooth: PluginBluetoothFalso;
  let permisoMovimiento: ReturnType<typeof vi.fn>;
  let escucharMovimiento: ReturnType<typeof vi.fn>;
  let continuar: ReturnType<typeof vi.fn>;
  let confirmar: ReturnType<typeof vi.fn>;
  let invitado: ReturnType<typeof signal<boolean>>;
  let salir: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.removeItem('movird.permisos');
    localStorage.removeItem('movird.accesos-iniciales');
    gps = new PluginUbicacionFalso();
    Object.assign(gps, { requestPermissions: vi.fn(async () => gps.checkPermissions()) });
    bluetooth = new PluginBluetoothFalso();
    vi.spyOn(bluetooth, 'requestPermissions');
    permisoMovimiento = vi.fn(async () => 'granted' as const);
    escucharMovimiento = vi.fn(async () => ({ remove: async () => undefined }));
    continuar = vi.fn();
    confirmar = vi.fn(async () => true);
    invitado = signal(true);
    salir = vi.fn(() => invitado.set(false));
    TestBed.configureTestingModule({
      imports: [ConfiguracionPage],
      providers: [
        { provide: DialogoPermisosService, useValue: { confirmar } },
        { provide: SesionService, useValue: { invitado, salir } },
        provideRouter([]),
        proveerPluginUbicacionFalso(gps),
        proveerBluetoothFalso(bluetooth),
        {
          provide: PLUGIN_MOVIMIENTO,
          useValue: { pedirPermiso: permisoMovimiento, escuchar: escucharMovimiento },
        },
        { provide: NavController, useValue: { navigateRoot: continuar } },
      ],
    });
    fixture = TestBed.createComponent(ConfiguracionPage);
    TestBed.inject(PermisosInicialesService).preparar();
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.removeItem('movird.permisos');
    localStorage.removeItem('movird.accesos-iniciales');
    localStorage.removeItem('movird.apariencia');
  });

  it('solicita ubicación y movimiento al entrar, una sola vez y sin lecturas de movimiento', async () => {
    const permisos = TestBed.inject(PermisosInicialesService);
    expect(TestBed.inject(UbicacionService).permitida()).toBe(false);
    // Bluetooth no se toca: se pide al compartir un parqueo
    expect(TestBed.inject(BluetoothService).permitido()).toBe(true);
    expect(TestBed.inject(MovimientoService).habilitado()).toBe(false);
    expect(permisoMovimiento).not.toHaveBeenCalled();
    expect(bluetooth.requestPermissions).not.toHaveBeenCalled();
    expect(gps.lecturasPedidas).toHaveLength(0);
    await permisos.solicitar();
    await vi.waitFor(() => expect(gps.lecturasPedidas).toHaveLength(1));
    fixture.detectChanges();
    expect(permisoMovimiento).toHaveBeenCalledOnce();
    expect(confirmar).not.toHaveBeenCalled();
    expect(escucharMovimiento).not.toHaveBeenCalled();
    expect(bluetooth.requestPermissions).not.toHaveBeenCalled();
    expect(bluetooth.llamo('startScan')).toBe(false);
    expect(TestBed.inject(MovimientoService).habilitado()).toBe(true);
    expect(TestBed.inject(UbicacionService).permitida()).toBe(true);
    expect(TestBed.inject(BluetoothService).permitido()).toBe(true);
    expect(TestBed.inject(PreferenciasPermisosService).bienvenidaCompleta()).toBe(true);
    await permisos.solicitar();
    expect(permisoMovimiento).toHaveBeenCalledOnce();
    expect(continuar).not.toHaveBeenCalled();
  });

  it('aplaza la ubicación hasta que Inicio se haya mostrado y no pide Bluetooth', async () => {
    const permisos = TestBed.inject(PermisosInicialesService);
    permisos.iniciarMovimientoDesdeAcceso();
    expect(permisoMovimiento).toHaveBeenCalledOnce();
    expect(bluetooth.requestPermissions).not.toHaveBeenCalled();
    expect(TestBed.inject(UbicacionService).permitida()).toBe(false);
    await permisos.solicitar();
    expect(permisoMovimiento).toHaveBeenCalledOnce();
    expect(bluetooth.requestPermissions).not.toHaveBeenCalled();
    expect(TestBed.inject(UbicacionService).permitida()).toBe(true);
  });

  it('si se necesita un gesto nuevo, pide la ubicación antes del nuevo gesto de WebKit', async () => {
    const anterior = Object.getOwnPropertyDescriptor(navigator, 'userActivation');
    Object.defineProperty(navigator, 'userActivation', {
      configurable: true,
      value: { isActive: false },
    });
    const gpsSolicitar = vi.fn(async () => gps.checkPermissions());
    Object.assign(gps, { requestPermissions: gpsSolicitar });
    const alertas = TestBed.inject(AlertController);
    vi.spyOn(alertas, 'create').mockImplementation(async (opciones) => {
      expect(gpsSolicitar).toHaveBeenCalledOnce();
      expect(bluetooth.requestPermissions).not.toHaveBeenCalled();
      expect(permisoMovimiento).not.toHaveBeenCalled();
      const permitir = opciones?.buttons?.find(
        (b) => typeof b === 'object' && b.text === 'Permitir',
      );
      return {
        present: async () => undefined,
        onDidDismiss: async () => {
          if (typeof permitir === 'object') permitir.handler?.({} as never);
          return {};
        },
      } as never;
    });
    try {
      await TestBed.inject(PermisosInicialesService).solicitar();
      expect(permisoMovimiento).toHaveBeenCalledOnce();
      expect(TestBed.inject(UbicacionService).permitida()).toBe(true);
      expect(TestBed.inject(BluetoothService).permitido()).toBe(true);
    } finally {
      if (anterior) Object.defineProperty(navigator, 'userActivation', anterior);
      else Reflect.deleteProperty(navigator, 'userActivation');
    }
  });

  it('consulta los permisos del nuevo acceso aunque la antigua bienvenida se haya completado', async () => {
    const preferencias = TestBed.inject(PreferenciasPermisosService);
    preferencias.completarBienvenida();
    await TestBed.inject(PermisosInicialesService).solicitar();
    expect(permisoMovimiento).toHaveBeenCalledOnce();
    expect(bluetooth.requestPermissions).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem('movird.accesos-iniciales')!)).toEqual(['invitado']);
  });

  describe('interruptor de Bluetooth', () => {
    const interruptor = () =>
      fixture.nativeElement.querySelector(
        'ion-toggle[aria-label="Permitir Bluetooth"]',
      ) as HTMLIonToggleElement;

    async function tocar(checked: boolean) {
      interruptor().dispatchEvent(new CustomEvent('ionChange', { detail: { checked } }));
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(interruptor().disabled).toBe(false);
      });
    }

    it('empieza apagado y se activa, se apaga y se vuelve a activar desde aquí', async () => {
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(interruptor().disabled).toBe(false);
      });
      expect(interruptor().checked).toBe(false);

      await tocar(true);
      expect(confirmar).toHaveBeenCalledWith('bluetooth');
      expect(bluetooth.requestPermissions).toHaveBeenCalledOnce();
      expect(interruptor().checked).toBe(true);

      await tocar(false);
      expect(interruptor().checked).toBe(false);
      expect(TestBed.inject(BluetoothService).estado()).toBe('desactivado');

      await tocar(true);
      expect(interruptor().checked).toBe(true);
    });

    it('sigue apagado si la persona o el teléfono dicen que no', async () => {
      confirmar.mockResolvedValueOnce(false);
      await tocar(true);
      expect(bluetooth.requestPermissions).not.toHaveBeenCalled();
      expect(interruptor().checked).toBe(false);

      bluetooth.permiso = 'denied';
      await tocar(true);
      expect(interruptor().checked).toBe(false);
      expect(TestBed.inject(BluetoothService).estado()).toBe('sin-permiso');
    });

    it('en el navegador también se activa, sin llamar al Bluetooth del teléfono', async () => {
      const servicio = TestBed.inject(BluetoothService) as unknown as { disponible: boolean };
      servicio.disponible = false;

      await tocar(true);

      expect(confirmar).toHaveBeenCalledWith('bluetooth');
      expect(bluetooth.requestPermissions).not.toHaveBeenCalled();
      expect(interruptor().checked).toBe(true);
    });
  });

  it('al entrar revisa el permiso, también en el navegador: el interruptor no miente', async () => {
    const ubicacion = TestBed.inject(UbicacionService);
    await ubicacion.cambiarPermiso(true);
    expect(ubicacion.permitida()).toBe(true);
    gps.permiso = 'denied';

    fixture.componentInstance.ionViewWillEnter();
    await vi.waitFor(() => expect(ubicacion.estado()).toBe('sin-permiso'));
    fixture.detectChanges();

    const interruptor = fixture.nativeElement.querySelector('ion-toggle');
    expect(interruptor.checked).toBe(false);
    expect(fixture.nativeElement.querySelector('.aviso')?.textContent).toContain(
      'Permítela en los ajustes',
    );
  });

  it('solo ofrece la salida del invitado, y pregunta antes de borrar sus datos', async () => {
    const botones = Array.from<HTMLButtonElement>(
      fixture.nativeElement.querySelectorAll('.ajustes'),
    );
    expect(fixture.nativeElement.textContent).not.toContain('Iniciar sesión');
    expect(fixture.nativeElement.textContent).not.toContain('Tu cuenta');
    const tocarSalir = async (respuesta: string) => {
      const crear = vi.fn(async () => ({
        present: async () => undefined,
        onDidDismiss: async () => ({ role: respuesta }),
      }));
      vi.spyOn(TestBed.inject(AlertController), 'create').mockImplementation(crear as never);
      const boton = botones.find((b) => b.textContent?.includes('Salir'))!;
      boton.click();
      boton.click(); // dos toques seguidos, una sola pregunta
      await fixture.whenStable();
      expect(crear).toHaveBeenCalledOnce();
    };

    await tocarSalir('cancel');
    expect(salir).not.toHaveBeenCalled();
    await tocarSalir('destructive');
    expect(salir).toHaveBeenCalledOnce();
  });

  it('vuelve a solicitar los permisos desde Configuración conservando la apariencia', async () => {
    const preferencias = TestBed.inject(PreferenciasPermisosService);
    const apariencia = TestBed.inject(AparienciaService);
    apariencia.cambiar('oscuro');
    await TestBed.inject(PermisosInicialesService).solicitar();
    fixture.detectChanges();
    const repetir = Array.from<HTMLButtonElement>(
      fixture.nativeElement.querySelectorAll('.ajustes'),
    ).find((boton) => boton.textContent?.includes('Volver a pedir los permisos'))!;
    repetir.click();
    await vi.waitFor(() => expect(permisoMovimiento).toHaveBeenCalledTimes(2));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(preferencias.bienvenidaCompleta()).toBe(true);
    expect(fixture.nativeElement.querySelector('h1').textContent).toBe('Permisos de la app');
    expect(TestBed.inject(UbicacionService).permitida()).toBe(true);
    expect(TestBed.inject(BluetoothService).permitido()).toBe(true);
    expect(TestBed.inject(MovimientoService).habilitado()).toBe(true);
    expect(apariencia.modo()).toBe('oscuro');
  });

  it('al volver a pedir los permisos pregunta uno por uno y respeta un «No permitir»', async () => {
    const permisos = TestBed.inject(PermisosInicialesService);
    await permisos.solicitar();
    expect(confirmar).not.toHaveBeenCalled();

    // Ya estaban permitidos: el sistema no preguntaría nada
    await permisos.repetir();
    expect(confirmar.mock.calls).toEqual([['movimiento'], ['ubicacion'], ['bluetooth']]);
    expect(TestBed.inject(UbicacionService).permitida()).toBe(true);
    expect(TestBed.inject(BluetoothService).activado()).toBe(true);

    confirmar.mockResolvedValue(false);
    await permisos.repetir();
    expect(TestBed.inject(MovimientoService).habilitado()).toBe(false);
    expect(TestBed.inject(UbicacionService).estado()).toBe('desactivada');
    expect(TestBed.inject(BluetoothService).estado()).toBe('desactivado');
  });

  it('al volver a pedirlos, un «No permitir» no detiene las otras preguntas', async () => {
    confirmar.mockImplementation(async (acceso: string) => acceso !== 'ubicacion');

    await TestBed.inject(PermisosInicialesService).repetir();

    expect(TestBed.inject(MovimientoService).habilitado()).toBe(true);
    expect(TestBed.inject(UbicacionService).permitida()).toBe(false);
    expect(TestBed.inject(BluetoothService).activado()).toBe(true);
  });

  it('informa si el sistema deniega los accesos y ofrece abrir sus ajustes', async () => {
    Object.assign(gps, { requestPermissions: async () => gps.checkPermissions() });
    gps.permiso = 'denied';
    permisoMovimiento.mockResolvedValue('denied');
    await TestBed.inject(PermisosInicialesService).repetir();
    await vi.waitFor(() => expect(TestBed.inject(UbicacionService).estado()).toBe('sin-permiso'));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(TestBed.inject(UbicacionService).permitida()).toBe(false);
    expect(TestBed.inject(MovimientoService).habilitado()).toBe(false);
    const avisos = fixture.nativeElement.querySelectorAll('.aviso');
    expect(avisos).toHaveLength(2);
    const abrir = fixture.nativeElement.querySelector(
      '[aria-label="Abrir ajustes de ubicación"]',
    ) as HTMLButtonElement;
    expect(abrir).not.toBeNull();
    abrir.click();
    await fixture.whenStable();
    expect(bluetooth.llamo('openAppSettings')).toBe(true);
    expect(
      fixture.nativeElement.querySelector('[aria-label="Abrir ajustes de movimiento"]'),
    ).not.toBeNull();
    gps.permiso = 'granted';
    permisoMovimiento.mockResolvedValue('granted');
    await TestBed.inject(PermisosInicialesService).repetir();
    await vi.waitFor(() => expect(TestBed.inject(UbicacionService).permitida()).toBe(true));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.aviso')).toHaveLength(0);
  });
});
