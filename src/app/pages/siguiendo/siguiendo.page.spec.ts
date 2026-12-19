import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NavController } from '@ionic/angular/lazy';
import * as L from 'leaflet';
import { distanciaMetros } from '../../data/geo';
import { Coordenadas } from '../../data/parqueos';
import { RelojService } from '../../services/reloj.service';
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
import { PluginVozFalso, proveerVozFalsa } from '../../testing/voz-falsa';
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
  let volver: ReturnType<typeof vi.fn>;
  const pagina = () => fixture.nativeElement as HTMLElement;
  const texto = (selector: string) =>
    pagina().querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();

  beforeEach(() => {
    rutas = new RutaFalsa();
    voz = new PluginVozFalso();
    pantalla = new PluginPantallaFalso();
    volver = vi.fn().mockResolvedValue(true);
    TestBed.configureTestingModule({
      imports: [SiguiendoPageModule],
      providers: [
        provideRouter([]),
        proveerUbicacionFalsa(),
        proveerRutaFalsa(rutas),
        proveerVozFalsa(voz),
        proveerPantallaFalsa(pantalla),
        proveerAlmacenamientoFalso(),
        { provide: NavController, useValue: { navigateBack: volver } },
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
