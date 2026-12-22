import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ModalController, ScrollCustomEvent } from '@ionic/angular/lazy';
import { RelojService } from '../../services/reloj.service';
import { iconosSinOcultar } from '../../testing/accesibilidad';
import { UbicacionService } from '../../services/ubicacion.service';
import { proveerAlmacenamientoFalso } from '../../testing/almacenamiento-falso';
import {
  UbicacionFalsa,
  posicionDePrueba,
  proveerUbicacionFalsa,
} from '../../testing/ubicacion-falsa';
import { ResultadosPage } from './resultados.page';
import { ResultadosPageModule } from './resultados.module';

describe('ResultadosPage', () => {
  let fixture: ComponentFixture<ResultadosPage>;
  let pagina: ResultadosPage;

  const nombres = () => pagina.resultados().map((p) => p.nombre.replace('Parqueo ', ''));
  const dom = () => fixture.nativeElement as HTMLElement;

  function abrir(filtro?: string) {
    TestBed.configureTestingModule({
      imports: [ResultadosPageModule],
      providers: [provideRouter([]), proveerAlmacenamientoFalso(), proveerUbicacionFalsa()],
    });
    TestBed.overrideProvider(ModalController, { useValue: { create: vi.fn() } });
    // A las 6:00 p. m.: Las Carreras ya cerró (7:00 a. m. – 5:00 p. m.)
    TestBed.inject(RelojService).ahora.set(new Date(2026, 11, 8, 18, 0));
    fixture = TestBed.createComponent(ResultadosPage);
    pagina = fixture.componentInstance;
    fixture.componentRef.setInput('filtro', filtro);
    fixture.detectChanges();
  }

  const ubicacion = () => TestBed.inject(UbicacionService) as unknown as UbicacionFalsa;

  it('sin atajo muestra todos', () => {
    abrir();

    expect(dom().querySelector('ion-title')?.textContent?.trim()).toBe('Cerca de ti');
    expect(nombres()).toHaveLength(5);
    expect(dom().querySelector('.resumen h2')?.textContent?.trim()).toBe('5 parqueos');
  });

  it('con ubicación ordena del más cercano al más lejano y lo dice', () => {
    abrir();
    // Pegado a Los Jardines
    ubicacion().posicion.set(posicionDePrueba({ lat: 19.4592, lng: -70.6944 }));
    ubicacion().estado.set('en-vivo');
    fixture.detectChanges();

    expect(nombres()).toEqual([
      'Los Jardines',
      'Las Carreras',
      'Monumento',
      'Calle del Sol',
      'Centro',
    ]);
    expect(dom().querySelector('.resumen p')?.textContent?.trim()).toBe('Más cercanos primero');
    expect(dom().querySelector('app-tarjeta-sin-ubicacion')).toBeNull();
  });

  it('sin ubicación no promete «más cercanos primero» y muestra la tarjeta para activarla', () => {
    abrir();

    expect(dom().querySelector('.resumen p')).toBeNull();
    expect(dom().querySelector('app-tarjeta-sin-ubicacion')).not.toBeNull();
  });

  it('al entrar lee la ubicación si ya hay permiso', () => {
    abrir();

    pagina.ionViewWillEnter();

    expect(ubicacion().vecesRevisada).toBe(1);
  });

  it('cada atajo de Inicio pone su título y su filtro', () => {
    abrir('privados');
    expect(dom().querySelector('ion-title')?.textContent?.trim()).toBe('Privados');
    expect(nombres()).toEqual(['Calle del Sol', 'Los Jardines']);
  });

  it('un filtro que no existe en la dirección muestra todos', () => {
    for (const filtro of ['otro', 'toString', 'constructor']) {
      abrir(filtro);
      expect(dom().querySelector('ion-title')?.textContent?.trim()).toBe('Cerca de ti');
      expect(nombres()).toHaveLength(5);
      TestBed.resetTestingModule();
    }
  });

  it('«Abiertos ahora» depende de la hora', () => {
    abrir('abiertos');
    expect(nombres()).not.toContain('Las Carreras');
  });

  it('la hoja no vuelve a ofrecer lo que ya fijó el atajo', () => {
    abrir('publicos');
    expect(pagina.mostrarTipo()).toBe(false);
    expect(pagina.mostrarAbiertos()).toBe(true);

    fixture.componentRef.setInput('filtro', 'abiertos');
    expect(pagina.mostrarTipo()).toBe(true);
    expect(pagina.mostrarAbiertos()).toBe(false);
  });

  it('los filtros de la hoja se suman al atajo y se pueden limpiar', () => {
    abrir('publicos');

    pagina.cambiarFiltros({ soloConfirmados: true });
    expect(nombres()).toEqual(['Centro', 'Monumento']);
    expect(pagina.hayFiltros()).toBe(true);

    pagina.limpiarFiltros();
    expect(nombres()).toEqual(['Centro', 'Monumento', 'Las Carreras']);
  });

  it('el buscador filtra dentro del atajo', () => {
    abrir('publicos');

    pagina.busqueda.set('jardines');
    fixture.detectChanges();

    expect(nombres()).toEqual([]);
    expect(dom().querySelector('.vacio h2')?.textContent?.trim()).toBe(
      'No hay parqueos con este filtro',
    );
  });

  it('al cambiar de atajo se empieza sin búsqueda ni filtros', () => {
    abrir('publicos');
    pagina.busqueda.set('centro');
    pagina.cambiarFiltros({ soloConfirmados: true });

    fixture.componentRef.setInput('filtro', 'privados');

    expect(pagina.busqueda()).toBe('');
    expect(pagina.hayFiltros()).toBe(false);
  });

  it('«Ver todos» quita búsqueda, filtros y atajo', () => {
    abrir('publicos');
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    pagina.busqueda.set('zzz');
    pagina.cambiarFiltros({ soloAbiertos: true });

    pagina.verTodos();

    expect(pagina.busqueda()).toBe('');
    expect(pagina.hayFiltros()).toBe(false);
    expect(navegar).toHaveBeenCalledWith(['/resultados'], { replaceUrl: true });
  });

  describe('en el mapa', () => {
    const pines = () => Array.from(dom().querySelectorAll<HTMLElement>('.marcador-parqueo'));
    const tarjeta = () => dom().querySelector('.hoja');
    const sugerencias = () => dom().querySelectorAll<HTMLElement>('.sugerencia-parqueo');
    const tocar = (elemento: Element | null) => {
      elemento!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      fixture.detectChanges();
    };
    function abrirMapa(filtro?: string) {
      abrir(filtro);
      pagina.elegirVista('mapa');
      fixture.detectChanges();
    }

    it.each([undefined, 'publicos', 'privados', 'abiertos'])(
      'con el atajo %s salen todos sus parqueos y ninguno elegido',
      (filtro) => {
        abrirMapa(filtro);

        expect(pines().map((p) => p.title)).toEqual(pagina.resultados().map((p) => p.nombre));
        expect(tarjeta()).toBeNull();
        expect(dom().querySelector('.pista')?.textContent).toBe('Selecciona un parqueo en el mapa');
        // El encabezado se vuelve transparente y el mapa pasa por detrás
        expect(dom().querySelector('ion-header')?.classList).toContain('encabezado-flotante');
        expect(dom().querySelector('ion-content')?.fullscreen).toBe(true);
      },
    );

    it('al tocar un pin sale su tarjeta con «Cómo llegar», y la ✕ la quita', () => {
      abrirMapa('publicos');
      const parqueo = pagina.resultados()[1];

      tocar(pines()[1]);
      expect(tarjeta()?.querySelector('ion-card-title')?.textContent).toContain(parqueo.nombre);
      expect(
        Array.from(tarjeta()!.querySelectorAll('.acciones ion-button')).map((b) =>
          b.textContent?.trim(),
        ),
      ).toEqual(['Ver detalles', 'Cómo llegar']);

      expect(dom().querySelector('.pista')).toBeNull();
      tocar(dom().querySelector('.hoja .cerrar'));
      expect(tarjeta()).toBeNull();
      expect(pines()).toHaveLength(pagina.resultados().length);
    });

    it('el buscador ofrece sugerencias y se puede elegir una, como en el Mapa', () => {
      abrirMapa('publicos');
      tocar(pines()[0]);

      pagina.buscar('monumento');
      fixture.detectChanges();
      expect(tarjeta()).toBeNull();
      expect(sugerencias()).toHaveLength(1);

      tocar(sugerencias()[0]);
      expect(sugerencias()).toHaveLength(0);
      expect(tarjeta()?.textContent).toContain('Parqueo Monumento');
    });

    it('si un filtro esconde el elegido, no reaparece elegido al quitarlo', () => {
      abrirMapa();
      tocar(pines().find((p) => p.title === 'Parqueo Centro')!);
      expect(tarjeta()).not.toBeNull();

      pagina.cambiarFiltros({ tipo: 'Privado' });
      pagina.limpiarFiltros();
      fixture.detectChanges();
      expect(tarjeta()).toBeNull();
    });

    it('en la lista el buscador solo filtra, sin sugerencias', () => {
      abrir('publicos');
      pagina.buscar('monumento');
      fixture.detectChanges();
      expect(nombres()).toEqual(['Monumento']);
      expect(sugerencias()).toHaveLength(0);
    });
  });

  it('el selector y el buscador van en el encabezado, para que no se vayan al bajar', () => {
    abrir();
    const encabezado = dom().querySelector('ion-header')!;
    const contenido = dom().querySelector('ion-content')!;

    expect(encabezado.querySelector('ion-segment.lista-o-mapa')).not.toBeNull();
    expect(encabezado.querySelector('ion-searchbar')).not.toBeNull();
    expect(encabezado.querySelector('.boton-filtro')).not.toBeNull();
    expect(contenido.querySelector('ion-segment, ion-searchbar')).toBeNull();
  });

  // En iOS, Ionic pone en fila lo de la barra y le quita el relleno de arriba y abajo
  it('el selector y el buscador ocupan todo el ancho y el espacio va en los controles', () => {
    abrir();
    // Se lee la regla de esta pantalla: getComputedStyle de jsdom a veces no la aplica
    const atributo = dom()
      .querySelector('.controles')!
      .getAttributeNames()
      .find((nombre) => nombre.startsWith('_ngcontent'));
    const regla = (clase: string) =>
      Array.from(document.styleSheets)
        .flatMap((hoja) => Array.from(hoja.cssRules))
        .find(
          (r): r is CSSStyleRule =>
            r instanceof CSSStyleRule && r.selectorText === `${clase}[${atributo}]`,
        )?.style;

    expect(regla('.controles')?.flexGrow).toBe('1');
    expect(regla('.controles')?.padding).toBe('4px 0px 12px');
    expect(regla('.lista-o-mapa')?.width).toBe('100%');
  });

  it('al bajar por la lista aparece el difuminado bajo el encabezado, y se quita al cambiar de vista', () => {
    abrir();
    const encabezado = () => dom().querySelector('ion-header')!.classList;
    const deslizar = (scrollTop: number) => {
      pagina.alDeslizar({ detail: { scrollTop } } as ScrollCustomEvent);
      fixture.detectChanges();
    };

    deslizar(0);
    expect(encabezado()).not.toContain('con-difuminado');
    deslizar(300);
    expect(encabezado()).toContain('con-difuminado');

    pagina.elegirVista('mapa');
    pagina.elegirVista('lista');
    fixture.detectChanges();
    expect(encabezado()).not.toContain('con-difuminado');
  });

  it('los íconos no se anuncian como imágenes sin nombre', () => {
    abrir();
    expect(iconosSinOcultar(dom())).toEqual([]);

    pagina.elegirVista('mapa');
    fixture.detectChanges();
    expect(iconosSinOcultar(dom())).toEqual([]);
  });
});
