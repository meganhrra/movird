import { PROBLEMAS_UBICACION } from '../../components/problema-ubicacion/problema-ubicacion.component';
import { DialogoPermisosService } from '../../services/dialogo-permisos.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import * as L from 'leaflet';
import { provideRouter, Router, RouterLink } from '@angular/router';
import { By } from '@angular/platform-browser';
import { MenuController, ModalController, NavController } from '@ionic/angular/lazy';
import { proveerAlmacenamientoFalso } from '../../testing/almacenamiento-falso';
import {
  UbicacionFalsa,
  posicionDePrueba,
  proveerUbicacionFalsa,
} from '../../testing/ubicacion-falsa';
import { iconosSinOcultar } from '../../testing/accesibilidad';
import { PARQUEOS } from '../../data/parqueos';
import { MovimientoService, PLUGIN_MOVIMIENTO } from '../../services/movimiento.service';
import { PreferenciasPermisosService } from '../../services/preferencias-permisos.service';
import { UbicacionService } from '../../services/ubicacion.service';
import { MapaPage } from './mapa.page';

describe('MapaPage', () => {
  let component: MapaPage;
  let fixture: ComponentFixture<MapaPage>;
  let menu: { swipeGesture: ReturnType<typeof vi.fn> };
  let ubicacion: UbicacionFalsa;
  let pedirPermisoMovimiento: ReturnType<typeof vi.fn>;
  let confirmar: ReturnType<typeof vi.fn>;

  const marcadores = (): HTMLElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('.leaflet-marker-icon.marcador-parqueo'));

  beforeEach(() => {
    menu = { swipeGesture: vi.fn() };
    pedirPermisoMovimiento = vi.fn(async () => 'granted' as const);
    confirmar = vi.fn(async () => true);
    TestBed.configureTestingModule({
      providers: [
        { provide: DialogoPermisosService, useValue: { confirmar } },
        provideRouter([]),
        proveerAlmacenamientoFalso(),
        proveerUbicacionFalsa(),
        {
          provide: PLUGIN_MOVIMIENTO,
          useValue: {
            pedirPermiso: pedirPermisoMovimiento,
            escuchar: async () => ({ remove: async () => undefined }),
          },
        },
      ],
    });
    // La tarjeta puede abrir la ventana de Bluetooth; en estas pruebas no se abre ninguna
    TestBed.overrideProvider(ModalController, { useValue: { create: vi.fn() } });
    TestBed.overrideProvider(MenuController, { useValue: menu });
    ubicacion = TestBed.inject(UbicacionService) as unknown as UbicacionFalsa;
    fixture = TestBed.createComponent(MapaPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  const avisoCentro = (): HTMLElement | null =>
    fixture.nativeElement.querySelector('app-aviso-ubicacion-mapa .aviso');

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it.each(['desactivada', 'sin-permiso', 'apagada'] as const)(
    'muestra una tarjeta con acceso a Configuración si la ubicación está %s',
    async (estado) => {
      ubicacion.estado.set(estado);
      fixture.detectChanges();
      const aviso = fixture.nativeElement.querySelector(
        'app-aviso-ubicacion-mapa .aviso',
      ) as HTMLElement;
      expect(aviso.textContent).toContain(PROBLEMAS_UBICACION[estado]!.titulo);
      expect(aviso.querySelector('[role="alert"]')).not.toBeNull();
      expect(aviso.querySelector('ion-button')?.textContent?.trim()).toBe('Configuración');
      const enlace = fixture.debugElement
        .queryAll(By.directive(RouterLink))
        .find((el) => el.nativeElement === aviso.querySelector('ion-button'))!;
      expect(TestBed.inject(Router).serializeUrl(enlace.injector.get(RouterLink).urlTree!)).toBe(
        '/configuracion?acceso=ubicacion',
      );
      ubicacion.estado.set('en-vivo');
      fixture.detectChanges();
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector('app-aviso-ubicacion-mapa .aviso')).toBeNull();
    },
  );

  it('permite explorar el mapa sin ubicación y deshabilita búsqueda, filtros y panel de parqueos', () => {
    component.elegir(PARQUEOS[0]);
    fixture.detectChanges();
    expect(component.seleccionado()).not.toBeNull();
    ubicacion.estado.set('sin-permiso');
    fixture.detectChanges();
    expect(marcadores()).toHaveLength(0);
    expect(component.seleccionado()).toBeNull();
    expect(fixture.nativeElement.querySelector('.buscador').disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('.boton-filtro').disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('.agarradera').disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('.panel-cuerpo')).toBeNull();
    component.elegir(PARQUEOS[0]);
    expect(component.seleccionado()).toBeNull();
    const visor = fixture.nativeElement.querySelector('.visor-mapa') as HTMLElement;
    expect(visor.hasAttribute('inert')).toBe(false);
    expect(fixture.nativeElement.querySelector('.recentrar')).not.toBeNull();
    fixture.nativeElement.querySelector('.recentrar').click();
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('app-aviso-ubicacion-mapa .aviso.resaltado'),
    ).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.boton-sensor')).toBeNull();
    const mapa = component['mapa']()!;
    expect(mapa.dragging.enabled()).toBe(true);
    expect(mapa.touchZoom.enabled()).toBe(true);
    expect(mapa.keyboard.enabled()).toBe(true);
    ubicacion.estado.set('en-vivo');
    fixture.detectChanges();
    expect(marcadores()).toHaveLength(PARQUEOS.length);
    expect(fixture.nativeElement.querySelector('.buscador').disabled).toBe(false);
    expect(fixture.nativeElement.querySelector('.boton-filtro').disabled).toBe(false);
    expect(fixture.nativeElement.querySelector('.agarradera').disabled).toBe(false);
    expect(component.seleccionado()).toBeNull();
    expect(visor.hasAttribute('inert')).toBe(false);
    expect(mapa.dragging.enabled()).toBe(true);
    expect(mapa.touchZoom.enabled()).toBe(true);
    expect(mapa.keyboard.enabled()).toBe(true);
    expect(fixture.nativeElement.querySelector('.recentrar')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.boton-sensor')).not.toBeNull();
  });

  it('al tocar el punto azul muestra los datos de ubicación y deja de mostrarlos si desaparece la posición', () => {
    ubicacion.estado.set('en-vivo');
    ubicacion.posicion.set({
      ...posicionDePrueba({ lat: 19.45, lng: -70.69 }, 8),
      altitud: 160,
      velocidad: 10,
      rumbo: 90,
      hora: Date.now(),
    });
    fixture.detectChanges();
    const punto = fixture.nativeElement.querySelector('.toque-ubicacion') as HTMLElement;
    expect(punto.getAttribute('aria-label')).toBe('Ver datos de tu ubicación');
    punto.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    const popup = fixture.nativeElement.querySelector('.popup-ubicacion') as HTMLElement;
    expect(popup.textContent).toContain('Tu ubicación');
    expect(popup.textContent).toContain('160 m');
    expect(popup.textContent).toContain('36 km/h');
    expect(popup.textContent).toContain('90° E');
    expect(popup.textContent).toContain('70.69000° O');
    ubicacion.posicion.set(null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.punto-usuario')).toBeNull();
  });

  it('sin señal u otro error avisa en el centro, y el mapa sigue funcionando', () => {
    ubicacion.estado.set('sin-senal');
    fixture.detectChanges();
    expect(avisoCentro()?.textContent).toContain('No pudimos encontrar tu ubicación');
    expect(avisoCentro()?.textContent).toContain('Intentar de nuevo');
    expect(marcadores().length).toBeGreaterThan(0);
    expect(fixture.nativeElement.querySelector('.buscador').disabled).toBe(false);

    ubicacion.estado.set('error');
    fixture.detectChanges();
    expect(avisoCentro()?.textContent).toContain('Algo falló');
  });

  it('sin señal, el aviso no tapa lo que se busca o se elige', async () => {
    ubicacion.estado.set('sin-senal');
    component.elegir(PARQUEOS[0]);
    fixture.detectChanges();
    expect(avisoCentro()).toBeNull();

    component.buscar('monumento');
    fixture.detectChanges();
    expect(avisoCentro()).toBeNull();

    component.buscar('');
    fixture.detectChanges();
    expect(avisoCentro()).not.toBeNull();
  });

  it('el aviso sin señal se cierra, y el botón de centrar lo vuelve a mostrar', async () => {
    ubicacion.estado.set('sin-senal');
    fixture.detectChanges();
    avisoCentro()!.querySelector<HTMLButtonElement>('.cerrar')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(avisoCentro()).toBeNull();

    fixture.nativeElement.querySelector('.recentrar').click();
    fixture.detectChanges();
    expect(avisoCentro()).not.toBeNull();
  });

  it('desde la ventanita del punto azul, «Ver más» lleva a Tu ubicación', () => {
    const nav = TestBed.inject(NavController);
    const ir = vi.spyOn(nav, 'navigateRoot').mockResolvedValue(true);
    ubicacion.estado.set('en-vivo');
    ubicacion.posicion.set({
      ...posicionDePrueba({ lat: 19.45, lng: -70.69 }, 8),
      hora: Date.now(),
    });
    fixture.detectChanges();
    const punto = fixture.nativeElement.querySelector('.punto-usuario') as HTMLElement;
    punto.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    const verMas = fixture.nativeElement.querySelector('.popup-ver-mas') as HTMLButtonElement;
    expect(verMas.textContent).toBe('Ver más');
    verMas.click();

    expect(ir).toHaveBeenCalledWith('/tu-ubicacion');
    expect(fixture.nativeElement.querySelector('.popup-ubicacion')).toBeNull();
  });

  describe('ventanita del sensor', () => {
    const buscar = <T extends HTMLElement>(selector: string) =>
      (fixture.nativeElement as HTMLElement).querySelector<T>(selector);
    const boton = () => buscar<HTMLButtonElement>('.boton-sensor')!;
    const accion = (texto: string) =>
      Array.from<HTMLElement>(
        fixture.nativeElement.querySelectorAll('app-ventana-sensor .accion'),
      ).find((e) => e.textContent?.trim() === texto)!;
    const estabilizar = async () => {
      await fixture.whenStable();
      fixture.detectChanges();
    };

    beforeEach(() => {
      component.ionViewWillEnter();
      fixture.detectChanges();
    });

    afterEach(() => component.ionViewWillLeave());

    it('el primer toque pide el permiso, activa el sensor y muestra X, Y y Z', async () => {
      expect(pedirPermisoMovimiento).not.toHaveBeenCalled();
      expect(buscar('app-ventana-sensor')).toBeNull();

      boton().click();
      await estabilizar();
      expect(pedirPermisoMovimiento).toHaveBeenCalledOnce();
      expect(boton().getAttribute('aria-label')).toBe('Sensor de movimiento, activado');

      TestBed.inject(MovimientoService).lectura.set({ x: -1.24, y: 0.5, z: 9.81 });
      await estabilizar();
      const ejes = Array.from(
        fixture.nativeElement.querySelectorAll('app-ventana-sensor dl div') as Iterable<Element>,
      ).map((e) => e.textContent?.replace(/\s+/g, ' ').trim());
      expect(ejes).toEqual(['X-1.2', 'Y0.5', 'Z9.8']);
    });

    it('si ya lo había permitido, un toque lo enciende sin volver a preguntar', async () => {
      TestBed.inject(PreferenciasPermisosService).cambiar('movimiento', true);

      boton().click();
      await estabilizar();

      expect(confirmar).not.toHaveBeenCalled();
      expect(boton().getAttribute('aria-label')).toBe('Sensor de movimiento, activado');
    });

    it('otro toque en el botón la cierra sin apagar el sensor', async () => {
      boton().click();
      await estabilizar();
      expect(boton().getAttribute('aria-expanded')).toBe('true');

      boton().click();
      await estabilizar();

      expect(boton().getAttribute('aria-expanded')).toBe('false');
      expect(TestBed.inject(MovimientoService).activo()).toBe(true);
    });

    it('«Ver más» lleva a Tu ubicación', async () => {
      const ir = vi.spyOn(TestBed.inject(NavController), 'navigateRoot').mockResolvedValue(true);
      boton().click();
      await estabilizar();

      accion('Ver más').click();

      expect(ir).toHaveBeenCalledWith('/tu-ubicacion');
    });

    it('se cierra al tocar fuera, pero no al tocarla', async () => {
      boton().click();
      await estabilizar();

      buscar('app-ventana-sensor h3')!.dispatchEvent(
        new Event('pointerdown', { bubbles: true, composed: true }),
      );
      await estabilizar();
      expect(boton().getAttribute('aria-expanded')).toBe('true');

      document.body.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));
      await estabilizar();
      expect(boton().getAttribute('aria-expanded')).toBe('false');
    });

    it('al abrirla se cierra la del punto azul, para que no se encimen', async () => {
      ubicacion.posicion.set(posicionDePrueba({ lat: 19.45, lng: -70.69 }));
      ubicacion.estado.set('en-vivo');
      await estabilizar();
      buscar('.punto-usuario')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(buscar('.popup-ubicacion')).not.toBeNull();

      boton().click();
      await estabilizar();

      expect(buscar('app-ventana-sensor')).not.toBeNull();
      expect(buscar('.popup-ubicacion')).toBeNull();
    });

    it('si falta el permiso lo dice y ofrece Configuración', async () => {
      pedirPermisoMovimiento.mockResolvedValue('denied');

      boton().click();
      await estabilizar();

      expect(buscar('app-ventana-sensor [role="alert"]')?.textContent).toContain(
        'Falta el permiso',
      );
      expect(accion('Configuración').getAttribute('href')).toBe('/configuracion?acceso=movimiento');
    });
  });

  it('cada sacudida vuelve a centrar el mapa y muestra un aviso breve', async () => {
    component.ionViewWillEnter();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.boton-sensor').click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-ventana-sensor')).not.toBeNull();

    const movimiento = TestBed.inject(MovimientoService);
    const centrar = vi.spyOn(component, 'recentrarMapa');
    movimiento.sacudida.set(true);
    movimiento.sacudidasDetectadas.update((cantidad) => cantidad + 1);
    fixture.detectChanges();
    expect(centrar).toHaveBeenCalledWith({ animar: true });
    expect(fixture.nativeElement.querySelector('.aviso-sacudida').textContent).toContain(
      'Mapa centrado',
    );
    expect(fixture.nativeElement.querySelector('app-ventana-sensor')).toBeNull();

    centrar.mockClear();
    movimiento.sacudidasDetectadas.update((cantidad) => cantidad + 1);
    fixture.detectChanges();
    expect(centrar).toHaveBeenCalledOnce();

    movimiento.sacudida.set(false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.aviso-sacudida')).toBeNull();
    component.ionViewWillLeave();
  });

  it('abre el mapa recogido, sin selección ni velocímetro', () => {
    component.ionViewWillEnter();
    fixture.detectChanges();
    expect(component.panelBajado()).toBe(true);
    expect(component.seleccionado()).toBeNull();
    expect(fixture.nativeElement.querySelector('app-tarjeta-parqueo')).toBeNull();
    expect(fixture.nativeElement.querySelector('.medidor-velocidad')).toBeNull();
    expect(marcadores().some((m) => m.classList.contains('elegido'))).toBe(false);
    component.ionViewWillLeave();
  });

  it('los íconos no se anuncian como imágenes sin nombre', () => {
    expect(iconosSinOcultar(fixture.nativeElement)).toEqual([]);
  });

  it('el panel muestra primero los parqueos más cercanos a ti, con su distancia', () => {
    const ubicacion = TestBed.inject(UbicacionService) as unknown as UbicacionFalsa;
    // Pegado a Los Jardines
    ubicacion.posicion.set(posicionDePrueba({ lat: 19.4592, lng: -70.6944 }));
    fixture.detectChanges();

    const filas = Array.from<HTMLElement>(
      fixture.nativeElement.querySelectorAll('ion-list.cercanos ion-item'),
    ).map((f) => [
      f.querySelector('ion-label')?.textContent,
      f.querySelector('ion-note')?.textContent,
    ]);
    expect(filas).toEqual([
      ['Parqueo Los Jardines', '10 m'],
      ['Parqueo Las Carreras', '760 m'],
      ['Parqueo Monumento', '800 m'],
    ]);
  });

  it('sin ubicación el panel no muestra distancias', () => {
    expect(fixture.nativeElement.querySelector('ion-list.cercanos ion-note')).toBeNull();
  });

  it('sin resultados, el aviso queda fuera de la lista', () => {
    component.buscar('zzzz');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.sin-resultados')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('ion-list.cercanos')).toBeNull();
    expect(fixture.nativeElement.querySelector('.panel-inferior app-tarjeta-parqueo')).toBeNull();
    expect(fixture.nativeElement.querySelector('.sugerencias-vacias')).not.toBeNull();
  });

  it('la ventana de filtros tiene nombre para el lector de pantalla', () => {
    const ventana: HTMLElement = fixture.nativeElement.querySelector('ion-modal.hoja-filtros');
    // Cuando Ionic ya registró ion-modal, el nombre pasa del elemento al diálogo de adentro
    const dialogo = ventana.shadowRoot?.querySelector('[role="dialog"]');
    const nombre = ventana.getAttribute('aria-label') ?? dialogo?.getAttribute('aria-label');

    expect(nombre).toBe('Filtros');
  });

  it('al volver de Detalles sigue elegido el mismo parqueo', () => {
    component.ionViewWillEnter();
    component.elegir(PARQUEOS[1]);
    component.ionViewWillLeave();
    component.ionViewWillEnter();

    expect(component.seleccionado()?.id).toBe(PARQUEOS[1].id);
    expect(component.panelBajado()).toBe(false);
    component.ionViewWillLeave();
  });

  it.each(['la ✕', 'un toque en el mapa'])('%s suelta el parqueo elegido', (como) => {
    component.elegir(PARQUEOS[1]);
    fixture.detectChanges();
    const cerrar = fixture.nativeElement.querySelector('.panel-inferior .cerrar');
    expect(cerrar.getAttribute('aria-label')).toBe('Cerrar ' + PARQUEOS[1].nombre);

    // Con el panel bajado se sigue viendo cuál es
    component.cambiarPanel(true);
    fixture.detectChanges();
    const agarradera = fixture.nativeElement.querySelector('.agarradera');
    expect(agarradera.textContent).toContain(PARQUEOS[1].nombre);

    if (como === 'la ✕') cerrar.click();
    else component['mapa']()!.fire('click');
    fixture.detectChanges();

    expect(component.seleccionado()).toBeNull();
    expect(component.panelBajado()).toBe(true);
    expect(fixture.nativeElement.querySelector('.panel-inferior .cerrar')).toBeNull();
  });

  it('tocar un pin lo elige y no lo suelta enseguida', () => {
    marcadores()[1].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(component.seleccionado()).not.toBeNull();
  });

  it('la tarjeta del parqueo elegido ofrece «Cómo llegar»', () => {
    component.elegir(PARQUEOS[2]);
    fixture.detectChanges();

    const botones = fixture.nativeElement.querySelectorAll(
      'app-tarjeta-parqueo .acciones ion-button',
    );
    expect(
      Array.from(botones as NodeListOf<HTMLElement>).map((b) => b.textContent?.trim()),
    ).toEqual(['Ver detalles', 'Cómo llegar']);
  });

  it('muestra un marcador por parqueo, con su nombre para el lector de pantalla', () => {
    expect(marcadores().map((m) => m.title)).toEqual(PARQUEOS.map((p) => p.nombre));
    expect(marcadores().every((m) => m.getAttribute('role') === 'button')).toBe(true);
  });

  it('el mapa solo muestra los parqueos que coinciden con la búsqueda', () => {
    component.buscar('Monumento');
    fixture.detectChanges();

    expect(marcadores().map((m) => m.title)).toEqual(['Parqueo Monumento']);
  });

  it('la entrada del buscador muestra coincidencias de dirección y permite seleccionarlas', () => {
    const buscador: HTMLElement = fixture.nativeElement.querySelector('ion-searchbar');
    buscador.dispatchEvent(
      new CustomEvent('ionInput', {
        detail: { value: '27 de febrero' },
        bubbles: true,
      }),
    );
    fixture.detectChanges();

    const sugerencias: NodeListOf<HTMLElement> =
      fixture.nativeElement.querySelectorAll('.sugerencia-parqueo');
    expect(sugerencias).toHaveLength(1);
    expect(sugerencias[0].textContent).toContain('Parqueo Los Jardines');
    expect(component.panelBajado()).toBe(true);

    sugerencias[0].click();
    fixture.detectChanges();
    expect(component.seleccionado()?.id).toBe(PARQUEOS[4].id);
    expect(component.panelBajado()).toBe(false);
    expect(fixture.nativeElement.querySelector('.sugerencias-busqueda')).toBeNull();

    buscador.dispatchEvent(new CustomEvent('ionInput', { detail: { value: '' }, bubbles: true }));
    fixture.detectChanges();
    expect(marcadores()).toHaveLength(PARQUEOS.length);
  });

  it('encuadra el resultado lejano y conserva el mapa al actualizarse el GPS', () => {
    ubicacion.posicion.set(posicionDePrueba(PARQUEOS[0].coordenadas));
    fixture.detectChanges();
    const encuadrar = vi.spyOn(L.Map.prototype, 'fitBounds');

    component.buscar('Los Jardines');
    fixture.detectChanges();
    const bounds = encuadrar.mock.lastCall?.[0] as L.LatLngBounds;
    expect(bounds.contains([PARQUEOS[4].coordenadas.lat, PARQUEOS[4].coordenadas.lng])).toBe(true);
    expect(bounds.contains([PARQUEOS[0].coordenadas.lat, PARQUEOS[0].coordenadas.lng])).toBe(false);

    const llamadas = encuadrar.mock.calls.length;
    ubicacion.posicion.set(posicionDePrueba({ lat: 19.44, lng: -70.7 }));
    fixture.detectChanges();
    expect(encuadrar.mock.calls).toHaveLength(llamadas);
    encuadrar.mockRestore();
  });

  it('al tocar un marcador se elige ese parqueo y se marca en el mapa', () => {
    component.cambiarPanel(true);
    const monumento = marcadores().find((m) => m.title === 'Parqueo Monumento')!;

    monumento.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    expect(component.seleccionado()?.nombre).toBe('Parqueo Monumento');
    expect(component.panelBajado()).toBe(false);
    const elegido = marcadores().find((m) => m.classList.contains('elegido'));
    expect(elegido?.querySelector('.etiqueta')?.textContent).toBe('Parqueo Monumento');
    expect(marcadores().filter((m) => m.classList.contains('elegido'))).toHaveLength(1);
  });

  it('muestra la atribución de OpenStreetMap', () => {
    const atribucion = fixture.nativeElement.querySelector('.leaflet-control-attribution');

    expect(atribucion?.textContent).toContain('OpenStreetMap contributors');
  });

  it('solo anima el encuadre cuando se toca el botón de centrar', () => {
    const encuadrar = vi.spyOn(L.Map.prototype, 'fitBounds');

    component.cambiarPanel(true);
    expect(encuadrar.mock.lastCall?.[1]?.animate).toBe(false);

    fixture.nativeElement.querySelector('.recentrar').click();
    expect(encuadrar.mock.lastCall?.[1]?.animate).toBe(true);
    encuadrar.mockRestore();
  });

  it('mientras se ve el mapa, deslizar desde el borde no abre el menú', () => {
    component.ionViewWillEnter();
    expect(menu.swipeGesture).toHaveBeenLastCalledWith(false);

    component.ionViewWillLeave();
    expect(menu.swipeGesture).toHaveBeenLastCalledWith(true);
  });

  describe('tu ubicación', () => {
    const tuPunto = (): HTMLElement | null =>
      fixture.nativeElement.querySelector('.leaflet-marker-icon.punto-usuario');

    // jsdom no mide nada: se le da al mapa el tamaño de un teléfono
    function darTamano(ancho: number, alto: number) {
      const mapa: HTMLElement = fixture.nativeElement.querySelector('.mapa');
      Object.defineProperty(mapa, 'clientWidth', { value: ancho });
      Object.defineProperty(mapa, 'clientHeight', { value: alto });
      component.ionViewDidEnter();
    }

    // Dónde quedó el punto azul dentro del mapa, en píxeles
    function lugarDelPunto(): L.Point {
      const panel = fixture.nativeElement.querySelector('.leaflet-map-pane');
      return L.DomUtil.getPosition(tuPunto()!).add(L.DomUtil.getPosition(panel));
    }

    it('sigue la ubicación solo mientras se ve el Mapa', () => {
      component.ionViewWillEnter();
      expect(ubicacion.siguiendo()).toBe(true);

      component.ionViewWillLeave();
      expect(ubicacion.siguiendo()).toBe(false);
    });

    it('sin posición no hay punto azul', () => {
      expect(tuPunto()).toBeNull();
    });

    it('muestra tu punto con el círculo de precisión', () => {
      ubicacion.posicion.set(posicionDePrueba(PARQUEOS[0].coordenadas, 20));
      fixture.detectChanges();

      expect(tuPunto()).not.toBeNull();
      expect(fixture.nativeElement.querySelector('path.circulo-precision')).not.toBeNull();
    });

    it('al llegar tu posición, el mapa se centra en ti entre el buscador y el panel', () => {
      darTamano(400, 800);
      ubicacion.posicion.set(posicionDePrueba({ lat: 19.46, lng: -70.7 }, 20));
      fixture.detectChanges();

      // A la mitad de lo libre: debajo del buscador (136 + 72) y encima del panel recogido (92 + 36)
      const { x, y } = lugarDelPunto();
      expect(Math.abs(x - 200)).toBeLessThanOrEqual(1);
      expect(Math.abs(y - (208 + 672) / 2)).toBeLessThanOrEqual(1);
    });

    it('si moviste el mapa, no te vuelve a centrar solo', () => {
      darTamano(400, 800);
      ubicacion.posicion.set(posicionDePrueba({ lat: 19.46, lng: -70.7 }, 20));
      fixture.detectChanges();
      const antes = lugarDelPunto();

      fixture.nativeElement.querySelector('.mapa').dispatchEvent(new Event('pointerdown'));
      ubicacion.posicion.set(posicionDePrueba({ lat: 19.461, lng: -70.7 }, 20));
      fixture.detectChanges();

      expect(lugarDelPunto().y).toBeLessThan(antes.y - 20);
    });
  });
});
