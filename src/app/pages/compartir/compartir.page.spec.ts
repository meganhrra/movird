import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import {
  AlertController,
  ModalController,
  ScrollCustomEvent,
  ToastController,
} from '@ionic/angular/lazy';

import { PARQUEOS } from '../../data/parqueos';
import {
  BluetoothService,
  CARACTERISTICA_PARQUEO,
  SERVICIO_MOVIRD,
} from '../../services/bluetooth.service';
import { FavoritosService } from '../../services/favoritos.service';
import { NetworkService } from '../../services/network.service';
import { RecibidosService } from '../../services/recibidos.service';
import { MENSAJE_SIN_CONEXION } from '../../services/sincronizacion.service';
import { proveerAlmacenamientoFalso } from '../../testing/almacenamiento-falso';
import { iconosSinOcultar } from '../../testing/accesibilidad';
import { PluginBluetoothFalso, proveerBluetoothFalso } from '../../testing/bluetooth-falso';
import { RedFalsa, proveerRedFalsa } from '../../testing/red-falsa';
import { CompartirPage } from './compartir.page';
import { CompartirPageModule } from './compartir.module';

describe('CompartirPage', () => {
  let plugin: PluginBluetoothFalso;
  let fixture: ComponentFixture<CompartirPage>;
  const abrirVentana = vi.fn();
  const crearAlerta = vi.fn();
  const crearAviso = vi.fn();

  function crear(esNativo = true) {
    plugin = new PluginBluetoothFalso();
    plugin.esNativo = esNativo;
    abrirVentana.mockReset().mockResolvedValue({ present: async () => undefined });
    crearAlerta.mockReset().mockResolvedValue({ present: async () => undefined });
    crearAviso.mockReset().mockResolvedValue({ present: async () => undefined });
    TestBed.configureTestingModule({
      imports: [CompartirPageModule],
      providers: [
        provideRouter([]),
        proveerAlmacenamientoFalso(),
        proveerRedFalsa(),
        proveerBluetoothFalso(plugin),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ToastController, useValue: { create: crearAviso } },
        { provide: AlertController, useValue: { create: crearAlerta } },
      ],
    });
    TestBed.overrideProvider(ModalController, { useValue: { create: abrirVentana } });
    fixture = TestBed.createComponent(CompartirPage);
    fixture.detectChanges();
  }

  async function entrar() {
    fixture.componentInstance.ionViewDidEnter();
    await vi.waitFor(() => expect(plugin.llamo('startAdvertising')).toBe(true));
    fixture.detectChanges();
  }

  function llega(id: number) {
    plugin.emitir('gattCharacteristicWriteRequest', {
      deviceId: 'A',
      service: SERVICIO_MOVIRD,
      characteristic: CARACTERISTICA_PARQUEO,
      value: Array.from(new TextEncoder().encode(String(id))),
    });
    fixture.detectChanges();
  }

  function texto(): string {
    return fixture.nativeElement.textContent;
  }

  function vecesQueSeAnuncio(): number {
    return plugin.llamadas.filter((l) => l.metodo === 'startAdvertising').length;
  }

  it('al entrar empieza a recibir', async () => {
    crear();

    await entrar();

    expect(texto()).toContain('Esperando un parqueo');
  });

  it('el parqueo que llega queda en el historial', async () => {
    crear();
    await entrar();

    llega(4);

    expect(texto()).toContain('Te enviaron este parqueo');
    await vi.waitFor(() =>
      expect(TestBed.inject(RecibidosService).lista()[0].parqueo).toEqual(PARQUEOS[3]),
    );
    fixture.componentInstance.cambiarPestana('historial');
    fixture.detectChanges();
    expect(texto()).toContain('Recibido hace un momento');
    expect(fixture.nativeElement.querySelector('.tarjetas').textContent).toContain(
      'Parqueo Las Carreras',
    );
  });

  it('en Historial deja de anunciarse y, si está vacío, lo dice debajo del buscador', async () => {
    crear();
    await entrar();

    fixture.componentInstance.cambiarPestana('historial');
    fixture.detectChanges();

    await vi.waitFor(() => expect(plugin.llamo('stopAdvertising')).toBe(true));
    expect(texto()).toContain('Todavía no te han enviado parqueos');
    expect(fixture.nativeElement.querySelector('ion-searchbar')).not.toBeNull();
  });

  it('el parqueo recibido ofrece primero «Ver en el mapa» y la tarjeta va sin botones', async () => {
    crear();
    await entrar();

    llega(4);

    const recibido = fixture.nativeElement.querySelector('.recibido') as HTMLElement;
    const botones = Array.from(recibido.querySelectorAll('.acciones ion-button'));
    expect(botones.map((b) => b.textContent?.trim())).toEqual([
      'Ver en el mapa',
      'Guardar en favoritos',
      'Descartar',
      'Recibir otro',
    ]);
    expect(recibido.querySelector('app-tarjeta-parqueo .acciones')).toBeNull();
  });

  it('guardar lo agrega a favoritos y deja la tarjeta para verlo en el mapa', async () => {
    crear();
    await entrar();
    llega(4);

    await fixture.componentInstance.guardar(PARQUEOS[3]);
    fixture.detectChanges();

    expect(TestBed.inject(FavoritosService).esFavorito(4)).toBe(true);
    expect(texto()).toContain('Ya está en tus favoritos');
    expect(texto()).toContain('Ver en el mapa');
    expect(texto()).not.toContain('Descartar');
    expect(vecesQueSeAnuncio()).toBe(1);
  });

  it('sin conexión, el aviso de guardado dura más para poder leerlo', async () => {
    crear();
    (TestBed.inject(NetworkService) as unknown as RedFalsa).conectado.set(false);

    await fixture.componentInstance.guardar(PARQUEOS[3]);

    expect(crearAviso).toHaveBeenCalledWith(
      expect.objectContaining({ message: MENSAJE_SIN_CONEXION, duration: 3000 }),
    );
  });

  it('descartar lo quita del historial y sigue recibiendo', async () => {
    crear();
    await entrar();
    llega(4);
    const recibidos = TestBed.inject(RecibidosService);
    await vi.waitFor(() => expect(recibidos.lista()).toHaveLength(1));

    await fixture.componentInstance.descartar(PARQUEOS[3]);

    expect(recibidos.lista()).toHaveLength(0);
    await vi.waitFor(() => expect(vecesQueSeAnuncio()).toBe(2));
    fixture.detectChanges();
    expect(texto()).not.toContain('Te enviaron este parqueo');
    expect(texto()).toContain('Esperando un parqueo');
  });

  it('al reenviar el parqueo desde su tarjeta, la tarjeta sigue en pantalla', async () => {
    crear();
    await entrar();
    llega(4);
    const bluetooth = TestBed.inject(BluetoothService);

    // Lo mismo que hace la ventana de enviar al abrirse y al cerrarse
    await bluetooth.buscarCercanos();
    await bluetooth.detener();
    fixture.detectChanges();

    expect(texto()).toContain('Te enviaron este parqueo');
    expect(texto()).toContain('Guardar en favoritos');
  });

  it('ver en el mapa abre el parqueo', async () => {
    crear();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    fixture.componentInstance.verEnMapa(3);

    expect(navegar).toHaveBeenCalledWith(['/mapa'], { queryParams: { id: 3 } });
  });

  it('en Enviar deja de anunciarse, muestra los favoritos primero y abre la ventana', async () => {
    crear();
    await entrar();

    fixture.componentInstance.cambiarPestana('enviar');
    fixture.detectChanges();

    await vi.waitFor(() => expect(plugin.llamo('stopAdvertising')).toBe(true));
    const grupos = Array.from(
      fixture.nativeElement.querySelectorAll('.grupo') as NodeListOf<HTMLElement>,
    ).map((g) => g.textContent?.trim());
    expect(grupos).toEqual(['Tus favoritos', 'Otros parqueos']);

    fixture.nativeElement.querySelector('.enviar').click();
    expect(abrirVentana).toHaveBeenCalledWith(
      expect.objectContaining({
        componentProps: { parqueo: PARQUEOS[0] },
        htmlAttributes: { 'aria-label': 'Enviar a un teléfono cercano' },
      }),
    );
  });

  it('en ninguna pestaña los íconos se anuncian como imágenes sin nombre', async () => {
    crear();
    await entrar();
    llega(4);
    await vi.waitFor(() => expect(TestBed.inject(RecibidosService).lista()).toHaveLength(1));
    expect(iconosSinOcultar(fixture.nativeElement)).toEqual([]);

    for (const pestana of ['enviar', 'historial'] as const) {
      fixture.componentInstance.cambiarPestana(pestana);
      fixture.detectChanges();
      expect(iconosSinOcultar(fixture.nativeElement)).toEqual([]);
    }
  });

  it('actualiza el tiempo de los compartidos cada minuto y al volver a la app', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(new Date(2026, 11, 8, 10, 0, 0));
    try {
      crear();
      await TestBed.inject(RecibidosService).agregar(PARQUEOS[0]);
      fixture.componentInstance.cambiarPestana('historial');
      fixture.detectChanges();
      const historial = () => fixture.nativeElement.querySelector('.tarjetas').textContent;
      expect(historial()).toContain('hace un momento');

      vi.advanceTimersByTime(5 * 60_000);
      fixture.detectChanges();
      expect(historial()).toContain('hace 5 minutos');

      // En segundo plano los temporizadores no corren: solo pasa la hora
      vi.setSystemTime(Date.now() + 10 * 60_000);
      document.dispatchEvent(new Event('visibilitychange'));
      fixture.detectChanges();
      expect(historial()).toContain('hace 15 minutos');
    } finally {
      vi.useRealTimers();
    }
  });

  it('en Enviar busca sin importar tildes ni mayúsculas', async () => {
    crear();
    const pagina = fixture.componentInstance;
    pagina.cambiarPestana('enviar');

    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('ion-searchbar')).not.toBeNull();

    pagina.busqueda.set('JARDINES');
    fixture.detectChanges();

    expect(pagina.gruposParaEnviar()).toEqual([
      { titulo: 'Otros parqueos', parqueos: [PARQUEOS[4]] },
    ]);
    pagina.busqueda.set('xyz');
    fixture.detectChanges();
    expect(texto()).toContain('No hay parqueos que coincidan');
  });

  it('en Historial, cada parqueo con su fecha y su botón es un solo elemento de la lista', async () => {
    crear();
    const recibidos = TestBed.inject(RecibidosService);
    await recibidos.agregar(PARQUEOS[0]);
    await recibidos.agregar(PARQUEOS[1]);

    fixture.componentInstance.cambiarPestana('historial');
    fixture.detectChanges();

    const lista: HTMLElement = fixture.nativeElement.querySelector('.tarjetas');
    expect(lista.getAttribute('role')).toBe('list');
    const elementos = Array.from(lista.children);
    expect(elementos).toHaveLength(2);
    for (const elemento of elementos) {
      expect(elemento.getAttribute('role')).toBe('listitem');
      expect(elemento.querySelector('.quitar')).not.toBeNull();
      expect(elemento.querySelector('app-tarjeta-parqueo')).not.toBeNull();
    }
  });

  it('en Historial busca y, mientras busca, oculta Borrar historial', async () => {
    crear();
    const recibidos = TestBed.inject(RecibidosService);
    await recibidos.agregar(PARQUEOS[0]);
    await recibidos.agregar(PARQUEOS[3]);
    const pagina = fixture.componentInstance;
    pagina.cambiarPestana('historial');

    pagina.busqueda.set('carreras');
    fixture.detectChanges();

    expect(pagina.historialFiltrado().map((r) => r.parqueo)).toEqual([PARQUEOS[3]]);
    expect(texto()).not.toContain('Borrar historial');
    pagina.cambiarPestana('enviar');
    expect(pagina.busqueda()).toBe('');
  });

  it('quita un parqueo del historial y Deshacer lo devuelve a su lugar', async () => {
    crear();
    const recibidos = TestBed.inject(RecibidosService);
    await recibidos.agregar(PARQUEOS[0], 1000);
    await recibidos.agregar(PARQUEOS[3], 2000);
    fixture.componentInstance.cambiarPestana('historial');
    fixture.detectChanges();

    // El más viejo (Parqueo Centro) es el segundo de la lista
    fixture.nativeElement.querySelectorAll('.quitar')[1].click();

    await vi.waitFor(() => expect(recibidos.lista().map((r) => r.parqueo)).toEqual([PARQUEOS[3]]));
    await vi.waitFor(() => expect(crearAviso).toHaveBeenCalled());
    const { message, buttons } = crearAviso.mock.calls[0][0] as {
      message: string;
      buttons: { text: string; handler: () => void }[];
    };
    expect(message).toBe('Parqueo Centro se quitó del historial');

    buttons.find((b) => b.text === 'Deshacer')?.handler();

    await vi.waitFor(() =>
      expect(recibidos.lista()).toEqual([
        { parqueo: PARQUEOS[3], fecha: 2000 },
        { parqueo: PARQUEOS[0], fecha: 1000 },
      ]),
    );
  });

  it('al bajar, el título se va y el selector y el buscador se quedan arriba (Enviar e Historial)', () => {
    crear();
    const dom = fixture.nativeElement as HTMLElement;

    for (const pestana of ['enviar', 'historial']) {
      fixture.componentInstance.cambiarPestana(pestana);
      fixture.detectChanges();
      const controles = dom.querySelector('.controles')!;

      expect(controles.querySelector('ion-segment')).not.toBeNull();
      expect(controles.querySelector('ion-searchbar')).not.toBeNull();
      expect(controles.contains(dom.querySelector('h1'))).toBe(false);
      expect(getComputedStyle(controles).position).toBe('sticky');
    }
  });

  it('el difuminado aparece solo cuando los controles llegan arriba', () => {
    crear();
    const dom = fixture.nativeElement as HTMLElement;
    const controles = dom.querySelector<HTMLElement>('.controles')!;
    const contenido = dom.querySelector<HTMLElement>('ion-content')!;
    vi.spyOn(contenido, 'getBoundingClientRect').mockReturnValue({ top: 64 } as DOMRect);
    const deslizar = (scrollTop: number, topControles: number) => {
      vi.spyOn(controles, 'getBoundingClientRect').mockReturnValue({
        top: topControles,
      } as DOMRect);
      fixture.componentInstance.alDeslizar({
        target: contenido,
        detail: { scrollTop },
      } as unknown as ScrollCustomEvent);
      fixture.detectChanges();
    };

    deslizar(0, 146);
    expect(controles.classList).not.toContain('fija');
    deslizar(40, 106);
    expect(controles.classList).not.toContain('fija');
    deslizar(200, 64);
    expect(controles.classList).toContain('fija');
    deslizar(0, 146);
    expect(controles.classList).not.toContain('fija');
  });

  it('borrar el historial pide confirmación', async () => {
    crear();
    const recibidos = TestBed.inject(RecibidosService);
    await recibidos.agregar(PARQUEOS[0]);

    await fixture.componentInstance.borrarHistorial();
    const { buttons } = crearAlerta.mock.calls[0][0] as {
      buttons: { text: string; handler?: () => void }[];
    };
    buttons.find((b) => b.text === 'Borrar')?.handler?.();

    await vi.waitFor(() => expect(recibidos.lista()).toHaveLength(0));
  });

  it('al salir de la pantalla deja de anunciarse', async () => {
    crear();
    await entrar();

    fixture.componentInstance.ionViewWillLeave();

    await vi.waitFor(() => expect(plugin.llamo('stopAdvertising')).toBe(true));
  });

  it('en el navegador explica que no está disponible', () => {
    crear(false);

    fixture.componentInstance.ionViewDidEnter();
    fixture.detectChanges();

    expect(texto()).toContain('usa la app de MoviRD en tu teléfono');
    expect(plugin.llamo('initialize')).toBe(false);
  });
});
