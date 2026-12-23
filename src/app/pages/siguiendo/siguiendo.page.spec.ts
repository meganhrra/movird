import { DialogoPermisosService } from '../../services/dialogo-permisos.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NavController } from '@ionic/angular/lazy';
import * as L from 'leaflet';
import { distanciaMetros } from '../../data/geo';
import { Coordenadas } from '../../data/parqueos';
import { RelojService } from '../../services/reloj.service';
import { MovimientoService, PLUGIN_MOVIMIENTO } from '../../services/movimiento.service';
import { UbicacionService } from '../../services/ubicacion.service';
import { iconosSinOcultar } from '../../testing/accesibilidad';
import { proveerAlmacenamientoFalso } from '../../testing/almacenamiento-falso';
import { PluginPantallaFalso, proveerPantallaFalsa } from '../../testing/pantalla-falsa';
import { RutaFalsa, proveerRutaFalsa, rutaDePrueba } from '../../testing/ruta-falsa';
import {
  UbicacionFalsa,
  posicionDePrueba,
  proveerUbicacionFalsa,
} from '../../testing/ubicacion-falsa';
import { PluginVibracionFalso, proveerVibracionFalsa } from '../../testing/vibracion-falsa';
import { PluginVozFalso, proveerVozFalsa } from '../../testing/voz-falsa';
import { ESPERA_LLEGADA_MS } from '../../data/navegacion';
import { NUEVA_RUTA_MS, REINTENTO_MS, SiguiendoPage } from './siguiendo.page';
import { SiguiendoPageModule } from './siguiendo.module';

const [, carreras, duarte] = rutaDePrueba().pasos.map((p) => p.punto);
// En Las Carreras, a 200 m del giro a la Duarte
const t = 1 - 200 / distanciaMetros(carreras, duarte);
const EN_LAS_CARRERAS: Coordenadas = {
  lat: carreras.lat + t * (duarte.lat - carreras.lat),
  lng: carreras.lng + t * (duarte.lng - carreras.lng),
};

describe('SiguiendoPage', () => {
  let fixture: ComponentFixture<SiguiendoPage>;
  let ubicacion: UbicacionFalsa;
  let rutas: RutaFalsa;
  let voz: PluginVozFalso;
  let pantalla: PluginPantallaFalso;
  let vibracion: PluginVibracionFalso;
  let volver: ReturnType<typeof vi.fn>;
  let avanzar: ReturnType<typeof vi.fn>;
  let aLaRaiz: ReturnType<typeof vi.fn>;
  const pagina = () => fixture.nativeElement as HTMLElement;
  const texto = (selector: string) =>
    pagina().querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();

  beforeEach(() => {
    rutas = new RutaFalsa();
    voz = new PluginVozFalso();
    pantalla = new PluginPantallaFalso();
    vibracion = new PluginVibracionFalso();
    volver = vi.fn().mockResolvedValue(true);
    avanzar = vi.fn().mockResolvedValue(true);
    aLaRaiz = vi.fn().mockResolvedValue(true);
    TestBed.configureTestingModule({
      imports: [SiguiendoPageModule],
      providers: [
        { provide: DialogoPermisosService, useValue: { confirmar: async () => true } },
        provideRouter([]),
        proveerUbicacionFalsa(),
        proveerRutaFalsa(rutas),
        proveerVozFalsa(voz),
        proveerPantallaFalsa(pantalla),
        proveerVibracionFalsa(vibracion),
        proveerAlmacenamientoFalso(),
        {
          provide: PLUGIN_MOVIMIENTO,
          useValue: {
            pedirPermiso: async () => 'granted',
            escuchar: async () => ({ remove: async () => undefined }),
          },
        },
        {
          provide: NavController,
          useValue: { navigateBack: volver, navigateForward: avanzar, navigateRoot: aLaRaiz },
        },
      ],
    });
    ubicacion = TestBed.inject(UbicacionService) as unknown as UbicacionFalsa;
    TestBed.inject(RelojService).ahora.set(new Date(2026, 11, 18, 9, 41));
    fixture = TestBed.createComponent(SiguiendoPage);
    fixture.componentRef.setInput('id', '1');
    fixture.detectChanges();
  });

  afterEach(() => vi.useRealTimers());

  const estarEn = async (coordenadas: Coordenadas, precision = 8) => {
    ubicacion.estado.set('en-vivo');
    ubicacion.posicion.set(posicionDePrueba(coordenadas, precision));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  it('mientras busca tu ubicación, lo dice y no muestra indicaciones', () => {
    expect(texto('.hoja .titulo')).toBe('Buscando dónde estás…');
    expect(pagina().querySelector('.indicacion')).toBeNull();
  });

  it.each([
    ['sin-senal', 'No pudimos encontrar tu ubicación', 'Intentar de nuevo'],
    ['error', 'Algo falló al buscar tu ubicación', 'Intentar de nuevo'],
    ['sin-permiso', 'Falta el permiso', 'Configuración'],
    ['apagada', 'Ubicación apagada', 'Configuración'],
  ] as const)(
    'con %s no dice que está buscando: avisa y ofrece cómo seguir',
    (estado, titulo, boton) => {
      ubicacion.estado.set(estado);
      fixture.detectChanges();

      expect(pagina().querySelector('.hoja .titulo')).toBeNull();
      expect(texto('app-aviso-ubicacion-mapa')).toContain(titulo);
      expect(texto('app-aviso-ubicacion-mapa ion-button')).toBe(boton);
      expect(pagina().querySelector('app-aviso-ubicacion-mapa .cerrar')).toBeNull();
      expect(pagina().querySelector('.hoja app-tarjeta-sin-ubicacion')).toBeNull();
      expect(texto('.destino .nombre')).toBe('Parqueo Centro');
    },
  );

  it('la hoja se baja para ver más mapa y deja a la vista cuánto falta', async () => {
    await estarEn(EN_LAS_CARRERAS);
    const plegable = () => pagina().querySelector('.hoja .plegable')!;
    expect(plegable().hasAttribute('inert')).toBe(false);

    pagina().querySelector<HTMLElement>('app-agarradera-hoja button')!.click();
    fixture.detectChanges();

    expect(plegable().hasAttribute('inert')).toBe(true);
    expect(plegable().textContent).toContain('Terminar');
    expect(plegable().querySelector('.titulo')).toBeNull();
    expect(texto('.hoja .titulo')).not.toBe('');
  });

  it('si se pierde la señal en el camino, avisa en la hoja sin tapar la ruta, y al volver sigue la guía', async () => {
    await estarEn(EN_LAS_CARRERAS);
    const antes = texto('.hoja .titulo');
    ubicacion.estado.set('sin-senal');
    fixture.detectChanges();
    expect(pagina().querySelector('.hoja .titulo')).toBeNull();
    expect(pagina().querySelector('.hoja app-tarjeta-sin-ubicacion')).not.toBeNull();
    expect(pagina().querySelector('app-aviso-ubicacion-mapa .aviso')).toBeNull();

    await estarEn(EN_LAS_CARRERAS);

    expect(pagina().querySelector('.hoja app-tarjeta-sin-ubicacion')).toBeNull();
    expect(texto('.hoja .titulo')).toBe(antes);
  });

  it('pide la ruta desde donde estás hasta el parqueo', async () => {
    await estarEn(EN_LAS_CARRERAS);

    expect(rutas.pedidas).toEqual([
      { desde: EN_LAS_CARRERAS, hasta: { lat: 19.45003, lng: -70.69638 } },
    ]);
  });

  it('arriba, la próxima indicación: la flecha, cuánto falta, qué hacer y en qué calle', async () => {
    await estarEn(EN_LAS_CARRERAS);

    expect(pagina().querySelector<HTMLIonIconElement>('.indicacion ion-icon')?.name).toBe(
      'giro-izquierda',
    );
    expect(texto('.indicacion .distancia')).toBe('200 m');
    expect(texto('.indicacion .accion')).toBe('Gira a la izquierda');
    expect(texto('.indicacion .calle')).toBe('Av. Juan Pablo Duarte');
  });

  it('muestra la velocidad y permite volver a seguir la ruta con una sacudida', async () => {
    const paginaSiguiendo = fixture.componentInstance;
    paginaSiguiendo.ionViewWillEnter();
    await estarEn(EN_LAS_CARRERAS);
    ubicacion.posicion.set({
      ...posicionDePrueba(EN_LAS_CARRERAS),
      velocidad: 12.5,
      hora: Date.now(),
    });
    fixture.detectChanges();
    expect(texto('.medidor-velocidad')).toBe('45 km/h');

    const boton = pagina().querySelector<HTMLButtonElement>('.boton-sensor')!;
    boton.click();
    await fixture.whenStable();
    fixture.detectChanges();
    // En camino no hay «Ver más»: sacaría a la persona de la ruta
    expect(pagina().querySelector('app-ventana-sensor dl')).not.toBeNull();
    expect(pagina().querySelector('app-ventana-sensor .accion')).toBeNull();

    paginaSiguiendo.movido.set(true);
    const movimiento = TestBed.inject(MovimientoService);
    movimiento.sacudida.set(true);
    movimiento.sacudidasDetectadas.update((cantidad) => cantidad + 1);
    fixture.detectChanges();
    expect(paginaSiguiendo.movido()).toBe(false);
    expect(texto('.aviso-sacudida')).toBe('Sacudida · Mapa centrado');
    paginaSiguiendo.ionViewWillLeave();
    expect(movimiento.activo()).toBe(false);
  });

  it('abajo, cuánto falta, a qué hora llegas y la precisión del GPS', async () => {
    await estarEn(EN_LAS_CARRERAS);

    expect(texto('.hoja .titulo')).toBe('1 min');
    // 200 m de Las Carreras + 349 m de la Duarte + 211 m de Calle del Sol; unos 69 s desde las 9:41
    expect(texto('.hoja .detalle')).toBe('760 m · Llegas a las 9:42 a. m.');
    expect(texto('.en-vivo')).toBe('En vivo · ±8 m');
    expect(texto('.destino .nombre')).toBe('Parqueo Centro');
    expect(texto('.destino .entrada')).toBe('Entrada por la calle del Sol');
  });

  it('con la ruta pide otra solo si te sales del camino', async () => {
    await estarEn(EN_LAS_CARRERAS);
    await estarEn({ lat: EN_LAS_CARRERAS.lat, lng: EN_LAS_CARRERAS.lng - 0.0005 });
    expect(rutas.pedidas).toHaveLength(1);

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + NUEVA_RUTA_MS);
    await estarEn(EN_LAS_CARRERAS);
    expect(rutas.pedidas).toHaveLength(1);

    // 0.001° de latitud son unos 111 m al norte de la ruta
    const afuera = { lat: EN_LAS_CARRERAS.lat + 0.001, lng: EN_LAS_CARRERAS.lng };
    await estarEn(afuera);

    expect(rutas.pedidas.map((p) => p.desde)).toEqual([EN_LAS_CARRERAS, afuera]);
  });

  it('si falla al pedir otra ruta, sigue con la que tenía', async () => {
    await estarEn(EN_LAS_CARRERAS);
    rutas.respuesta = null;
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + NUEVA_RUTA_MS);
    await estarEn({ lat: EN_LAS_CARRERAS.lat + 0.001, lng: EN_LAS_CARRERAS.lng });

    expect(rutas.pedidas).toHaveLength(2);
    expect(pagina().querySelector('path.ruta')).not.toBeNull();
    expect(texto('.hoja .titulo')).not.toBe('No se pudo cargar la ruta');
  });

  it('fuera del camino no pide otra ruta antes de 10 s', async () => {
    await estarEn(EN_LAS_CARRERAS);
    await estarEn({ lat: EN_LAS_CARRERAS.lat + 0.001, lng: EN_LAS_CARRERAS.lng });

    expect(rutas.pedidas).toHaveLength(1);
  });

  // El contenido de la hoja solo existe cuando Ionic la abre, y eso no pasa en jsdom: se prueba
  // lo que va a mostrar
  describe('lista de indicaciones', () => {
    it('se abre al tocar el cartel', async () => {
      await estarEn(EN_LAS_CARRERAS);

      pagina().querySelector<HTMLElement>('.indicacion')!.click();
      fixture.detectChanges();

      expect(fixture.componentInstance.listaAbierta()).toBe(true);
      expect(pagina().querySelector<HTMLIonModalElement>('ion-modal')!.isOpen).toBe(true);
    });

    it('lleva la calle en la que vas y cada maniobra con lo que se recorre hasta la siguiente', async () => {
      await estarEn(EN_LAS_CARRERAS);
      const pagina = fixture.componentInstance;

      expect(pagina.resumenLista()).toBe('1 min · 760 m hasta Parqueo Centro');
      expect(pagina.lista().map((f) => [f.icono, f.accion, f.calle, f.distancia])).toEqual([
        ['giro-recto', 'Sigue derecho', 'Av. Las Carreras', '200 m'],
        ['giro-izquierda', 'Gira a la izquierda', 'Av. Juan Pablo Duarte', '350 m'],
        ['giro-izquierda', 'Al final, gira a la izquierda', 'Calle del Sol', '210 m'],
        ['location-sharp', 'Llegas a Parqueo Centro', 'Entrada por la calle del Sol', ''],
      ]);
    });

    it('sin ruta no hay lista que abrir', async () => {
      rutas.respuesta = null;
      await estarEn(EN_LAS_CARRERAS);

      expect(pagina().querySelector<HTMLButtonElement>('.indicacion')!.disabled).toBe(true);
      expect(pagina().querySelector('.indicacion .abrir')).toBeNull();
    });
  });

  describe('si no se pudo cargar la ruta', () => {
    beforeEach(() => (rutas.respuesta = null));

    it('guía en línea recta y lo dice', async () => {
      await estarEn(EN_LAS_CARRERAS);

      expect(pagina().querySelector<HTMLIonIconElement>('.indicacion ion-icon')?.name).toBe(
        'navigate-outline',
      );
      expect(texto('.indicacion .accion')).toBe('Ve hacia el parqueo');
      expect(texto('.indicacion .calle')).toBe('En línea recta');
      expect(texto('.hoja .titulo')).toBe('No se pudo cargar la ruta');
      expect(texto('.hoja .detalle')).toBe('Te guiamos en línea recta mientras tanto.');
      expect(pagina().querySelector('.en-vivo')).toBeNull();
      expect(pagina().querySelector('path.linea-recta')).not.toBeNull();
    });

    it('vuelve a probar a los 30 s', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      await estarEn(EN_LAS_CARRERAS);
      vi.setSystemTime(Date.now() + REINTENTO_MS - 1);
      await estarEn(EN_LAS_CARRERAS);
      expect(rutas.pedidas).toHaveLength(1);

      vi.setSystemTime(Date.now() + 1);
      await estarEn(EN_LAS_CARRERAS);
      expect(rutas.pedidas).toHaveLength(2);
    });
  });

  describe('voz', () => {
    // La voz espera al almacenamiento y al idioma del equipo antes de hablar
    const dichos = async () => {
      await new Promise((listo) => setTimeout(listo));
      return voz.dichos.map((d) => d.text);
    };
    const boton = () => pagina().querySelector<HTMLButtonElement>('.sonido')!;

    it('lee la próxima maniobra al acercarte, sin repetirla con cada posición', async () => {
      await estarEn(EN_LAS_CARRERAS);
      await estarEn({ lat: EN_LAS_CARRERAS.lat, lng: EN_LAS_CARRERAS.lng - 0.00005 });

      expect(await dichos()).toEqual([
        'En 200 metros, gira a la izquierda hacia Avenida Juan Pablo Duarte',
      ]);
    });

    it('el botón la apaga y, al encenderla, dice enseguida la próxima maniobra', async () => {
      await estarEn(EN_LAS_CARRERAS);
      await dichos();

      boton().click();
      await dichos();
      fixture.detectChanges();
      expect(boton().getAttribute('aria-pressed')).toBe('false');
      expect(boton().querySelector<HTMLIonIconElement>('ion-icon')?.name).toBe(
        'volume-mute-outline',
      );
      expect(voz.callado).toBe(1);

      boton().click();
      expect(await dichos()).toEqual([
        'En 200 metros, gira a la izquierda hacia Avenida Juan Pablo Duarte',
        'En 200 metros, gira a la izquierda hacia Avenida Juan Pablo Duarte',
      ]);
      fixture.detectChanges();
      expect(boton().getAttribute('aria-pressed')).toBe('true');
    });

    it('al salir de la pantalla se calla', () => {
      fixture.componentInstance.ionViewWillLeave();

      expect(voz.callado).toBe(1);
    });
  });

  describe('al llegar', () => {
    // Parqueo Centro, y unos 20 m al norte
    const centro = { lat: 19.45003, lng: -70.69638 };
    const enLaPuerta = { lat: centro.lat + 0.00018, lng: centro.lng };
    const pasarPor = async (coordenadas: Coordenadas, velocidad: number) => {
      ubicacion.estado.set('en-vivo');
      ubicacion.posicion.set({ ...posicionDePrueba(coordenadas), velocidad });
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    const llegar = async () => {
      await estarEn(EN_LAS_CARRERAS);
      await pasarPor(enLaPuerta, 1);
    };
    const boton = (nombre: string) =>
      Array.from(pagina().querySelectorAll<HTMLElement>('app-llegaste ion-button')).find(
        (b) => b.textContent?.trim() === nombre,
      )!;

    it('despacio y a menos de 50 m: vibra, lo dice y pregunta si había espacio', async () => {
      await llegar();
      await new Promise((listo) => setTimeout(listo));

      expect(texto('app-llegaste h2')).toBe('¡Llegaste!');
      expect(texto('app-llegaste .nota')).toBe('Estás a menos de 50 m de Parqueo Centro.');
      expect(texto('app-llegaste .espacio')).toBe('¿Había espacio?');
      expect(vibracion.vibraciones).toHaveLength(1);
      expect(voz.dichos.at(-1)?.text).toBe('Llegaste a Parqueo Centro');
      expect(texto('.solo-lector')).toBe('¡Llegaste a Parqueo Centro! ¿Había espacio?');
    });

    it('ya no hay cartel, ni botón de voz, ni camino en el mapa', async () => {
      await llegar();

      expect(pagina().querySelector('.indicacion')).toBeNull();
      expect(pagina().querySelector('.sonido')).toBeNull();
      expect(pagina().querySelector('path.ruta')).toBeNull();
      expect(pagina().querySelector('path.linea-recta')).toBeNull();
    });

    it('al llegar no lee el aviso de la última maniobra, solo que llegaste', async () => {
      await llegar();
      await new Promise((listo) => setTimeout(listo));

      expect(voz.dichos.map((d) => d.text)).toEqual([
        'En 200 metros, gira a la izquierda hacia Avenida Juan Pablo Duarte',
        'Llegaste a Parqueo Centro',
      ]);
    });

    // El navegador no da la velocidad y, si no te mueves, tampoco manda otra lectura
    it('sin velocidad, cuenta a los 3 s cerca aunque no llegue otra lectura', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      await estarEn(EN_LAS_CARRERAS);
      await estarEn(enLaPuerta);
      await vi.advanceTimersByTimeAsync(ESPERA_LLEGADA_MS - 100);
      fixture.detectChanges();
      expect(pagina().querySelector('app-llegaste')).toBeNull();

      await vi.advanceTimersByTimeAsync(100);
      fixture.detectChanges();
      expect(texto('app-llegaste h2')).toBe('¡Llegaste!');
    });

    it('sin velocidad, si te vas antes de los 3 s no cuenta', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      await estarEn(EN_LAS_CARRERAS);
      await estarEn(enLaPuerta);
      await estarEn(EN_LAS_CARRERAS);
      await vi.advanceTimersByTimeAsync(ESPERA_LLEGADA_MS);
      fixture.detectChanges();

      expect(pagina().querySelector('app-llegaste')).toBeNull();
    });

    it('pasar frente al parqueo en el carro no cuenta', async () => {
      await estarEn(EN_LAS_CARRERAS);
      await pasarPor(enLaPuerta, 8);

      expect(pagina().querySelector('app-llegaste')).toBeNull();
      expect(vibracion.vibraciones).toHaveLength(0);
    });

    it('avisa una sola vez y deja de pedir rutas', async () => {
      await llegar();
      const pedidas = rutas.pedidas.length;
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(Date.now() + REINTENTO_MS);
      // Lejos de la ruta, donde antes pediría otra
      await pasarPor({ lat: centro.lat + 0.0003, lng: centro.lng + 0.0003 }, 0);

      expect(vibracion.vibraciones).toHaveLength(1);
      expect(rutas.pedidas).toHaveLength(pedidas);
    });

    it('«Sí, había» va a los detalles del parqueo', async () => {
      await llegar();

      boton('Sí, había').click();

      expect(volver).toHaveBeenCalledWith(['/parqueo', 1]);
    });

    it('con «No había» el mapa muestra a la vez el tuyo y los otros', async () => {
      const mapa = pagina().querySelector<HTMLElement>('.mapa')!;
      Object.defineProperty(mapa, 'clientHeight', { value: 800 });
      Object.defineProperty(mapa, 'clientWidth', { value: 400 });
      fixture.componentInstance.ionViewDidEnter();
      await llegar();

      boton('No había').click();
      fixture.detectChanges();
      await fixture.whenStable();

      const panel = L.DomUtil.getPosition(
        pagina().querySelector<HTMLElement>('.leaflet-map-pane')!,
      );
      const marcadores = Array.from(pagina().querySelectorAll<HTMLElement>('.marcador-parqueo'));
      expect(marcadores).toHaveLength(4);
      // Todos dentro de lo que se ve, con margen: el mapa termina 20 px debajo de la hoja
      for (const marcador of marcadores) {
        const { x, y } = L.DomUtil.getPosition(marcador).add(panel);
        expect(x).toBeGreaterThan(30);
        expect(x).toBeLessThan(400 - 30);
        expect(y).toBeGreaterThan(30);
        expect(y).toBeLessThan(800 - 20 - 30);
      }
    });

    describe('«No había»', () => {
      beforeEach(async () => {
        await llegar();
        boton('No había').click();
        fixture.detectChanges();
        await fixture.whenStable();
      });

      it('muestra los parqueos abiertos cerca, del más cercano al más lejano', () => {
        expect(texto('app-llegaste h2')).toBe('Parqueos cerca');
        const filas = Array.from(pagina().querySelectorAll('app-llegaste .fila')).map((f) => [
          f.querySelector('.nombre')?.textContent,
          f.querySelector('.datos')?.textContent,
        ]);
        expect(filas).toEqual([
          ['Parqueo Calle del Sol', 'Privado · 170 m · RD$ 75 por hora'],
          ['Parqueo Las Carreras', 'Público · 290 m · RD$ 60 por hora'],
          ['Parqueo Monumento', 'Público · 340 m · RD$ 50 por hora'],
        ]);
      });

      it('los íconos no se anuncian como imágenes sin nombre', () => {
        expect(iconosSinOcultar(pagina())).toEqual([]);
      });

      it('al tocar uno, abre sus detalles', () => {
        pagina().querySelector<HTMLButtonElement>('app-llegaste .fila')!.click();

        expect(avanzar).toHaveBeenCalledWith(['/parqueo', 2]);
      });

      it('«Ver en el mapa» abre el mapa y «Terminar», los detalles del parqueo', () => {
        boton('Ver en el mapa').click();
        expect(aLaRaiz).toHaveBeenCalledWith('/mapa');

        boton('Terminar').click();
        expect(volver).toHaveBeenCalledWith(['/parqueo', 1]);
      });
    });
  });

  it('dibuja lo que falta de la ruta, desde ti', async () => {
    await estarEn(EN_LAS_CARRERAS);

    expect(pagina().querySelector('path.ruta')).not.toBeNull();
    expect(pagina().querySelector('path.linea-recta')).toBeNull();
    expect(pagina().querySelector('.punto-usuario')).not.toBeNull();
  });

  it('lee tu ubicación cada 2 s mientras se ve la pantalla', () => {
    fixture.componentInstance.ionViewWillEnter();
    expect(ubicacion.seguimientos.at(-1)).toEqual({ cadaMs: 2000, activo: true });

    fixture.componentInstance.ionViewWillLeave();
    expect(ubicacion.siguiendo()).toBe(false);
  });

  it('la pantalla no se apaga sola mientras se ve', async () => {
    fixture.componentInstance.ionViewWillEnter();
    await fixture.whenStable();
    expect(pantalla.encendida).toBe(true);

    fixture.componentInstance.ionViewWillLeave();
    await fixture.whenStable();
    expect(pantalla.encendida).toBe(false);
  });

  // Leaflet anima el desplazamiento durante 0.25 s; por eso las esperas de 400 ms
  it('si mueves el mapa deja de seguirte, hasta que tocas «Volver a centrar»', async () => {
    const mapa = pagina().querySelector<HTMLElement>('.mapa')!;
    Object.defineProperty(mapa, 'clientHeight', { value: 800 });
    Object.defineProperty(mapa, 'clientWidth', { value: 400 });
    fixture.componentInstance.ionViewDidEnter();
    await estarEn(EN_LAS_CARRERAS);
    const lugar = () =>
      L.DomUtil.getPosition(pagina().querySelector<HTMLElement>('.punto-usuario')!).add(
        L.DomUtil.getPosition(pagina().querySelector<HTMLElement>('.leaflet-map-pane')!),
      );
    expect(pagina().querySelector('.volver')).toBeNull();

    mapa.dispatchEvent(new Event('pointerdown'));
    fixture.detectChanges();
    const antes = lugar();
    await estarEn({ lat: EN_LAS_CARRERAS.lat + 0.0002, lng: EN_LAS_CARRERAS.lng - 0.0003 });
    await new Promise((listo) => setTimeout(listo, 400));
    expect(lugar().y).toBeLessThan(antes.y - 10);
    expect(lugar().x).toBeLessThan(antes.x - 10);

    pagina().querySelector<HTMLElement>('.volver')!.click();
    fixture.detectChanges();
    await new Promise((listo) => setTimeout(listo, 400));
    expect(pagina().querySelector('.volver')).toBeNull();
    expect(Math.abs(lugar().x - antes.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(lugar().y - antes.y)).toBeLessThanOrEqual(1);
  });

  it('«Terminar» vuelve a Cómo llegar', () => {
    pagina().querySelector<HTMLElement>('.terminar')!.click();

    expect(volver).toHaveBeenCalledWith(['/parqueo', 1, 'como-llegar']);
  });

  it('los íconos no se anuncian como imágenes sin nombre', async () => {
    await estarEn(EN_LAS_CARRERAS);

    expect(iconosSinOcultar(pagina())).toEqual([]);
  });
});
