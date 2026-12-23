import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NavController } from '@ionic/angular/lazy';

import { UbicacionService, type Posicion } from '../../services/ubicacion.service';
import { MovimientoService, PLUGIN_MOVIMIENTO } from '../../services/movimiento.service';
import { PreferenciasPermisosService } from '../../services/preferencias-permisos.service';
import { iconosSinOcultar } from '../../testing/accesibilidad';
import { proveerAlmacenamientoFalso } from '../../testing/almacenamiento-falso';
import { PluginBluetoothFalso, proveerBluetoothFalso } from '../../testing/bluetooth-falso';
import {
  UbicacionFalsa,
  posicionDePrueba,
  proveerUbicacionFalsa,
} from '../../testing/ubicacion-falsa';
import { TuUbicacionPage } from './tu-ubicacion.page';
import { TuUbicacionPageModule } from './tu-ubicacion.module';

describe('TuUbicacionPage', () => {
  let fixture: ComponentFixture<TuUbicacionPage>;
  let pagina: TuUbicacionPage;
  let ubicacion: UbicacionFalsa;
  let pedirPermisoMovimiento: ReturnType<typeof vi.fn>;
  let navegar: ReturnType<typeof vi.fn>;

  const dom = () => fixture.nativeElement as HTMLElement;
  const texto = (selector: string) =>
    dom().querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  const dato = (titulo: string) =>
    Array.from(dom().querySelectorAll('.datos .dato'))
      .find((d) => d.querySelector('dt')?.textContent?.trim() === titulo)
      ?.querySelector('dd')
      ?.textContent?.trim();
  const extras = () =>
    Array.from(dom().querySelectorAll('.extras ion-item')).map(
      (i) =>
        `${i.querySelector('ion-label')?.textContent} ${i.querySelector('ion-note')?.textContent}`,
    );

  function conPosicion(cambios: Partial<Posicion> = {}, precision = 12) {
    ubicacion.posicion.set({
      ...posicionDePrueba({ lat: 19.45003, lng: -70.69638 }, precision),
      hora: Date.now() - 3000,
      ...cambios,
    });
    ubicacion.estado.set('en-vivo');
    fixture.detectChanges();
  }

  beforeEach(() => {
    pedirPermisoMovimiento = vi.fn(async () => 'granted' as const);
    navegar = vi.fn();
    TestBed.configureTestingModule({
      imports: [TuUbicacionPageModule],
      providers: [
        provideRouter([]),
        { provide: NavController, useValue: { navigateForward: navegar } },
        proveerAlmacenamientoFalso(),
        proveerUbicacionFalsa(),
        proveerBluetoothFalso(new PluginBluetoothFalso()),
        {
          provide: PLUGIN_MOVIMIENTO,
          useValue: {
            pedirPermiso: pedirPermisoMovimiento,
            escuchar: async () => ({ remove: async () => undefined }),
          },
        },
      ],
    });
    ubicacion = TestBed.inject(UbicacionService) as unknown as UbicacionFalsa;
    fixture = TestBed.createComponent(TuUbicacionPage);
    pagina = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('mientras no hay posición dice que está buscando, con la ruedita', () => {
    expect(texto('.buscando')).toBe('Buscando tu ubicación…');
    expect(dom().querySelector('.buscando ion-spinner')).not.toBeNull();
    expect(dom().querySelector('.datos')).toBeNull();
    expect(dom().querySelector('app-mini-mapa-ubicacion')).toBeNull();
    expect(dom().querySelector('.movimiento-datos .gestionar-acceso')).not.toBeNull();
  });

  it('con posición muestra el mini mapa, que lleva al Mapa', () => {
    conPosicion();

    const enlace = dom().querySelector<HTMLAnchorElement>('a.mini-mapa')!;
    expect(enlace.getAttribute('href')).toBe('/mapa');
    expect(enlace.getAttribute('aria-label')).toBe('Ver tu ubicación en el Mapa');
    expect(enlace.querySelector('app-mini-mapa-ubicacion')).not.toBeNull();
  });

  it('muestra latitud, longitud y precisión, con la precisión dicha en palabras', () => {
    conPosicion();

    expect(dato('Latitud')).toBe('19.45003° N');
    expect(dato('Longitud')).toBe('70.69638° O');
    expect(dato('Precisión')).toBe('±12 m');
    expect(texto('.palabras')).toBe('Estás en algún punto dentro de 12 m');
    expect(texto('.estado')).toBe('En vivo · hace 3 s');
    expect(dom().querySelector('.consejo')).toBeNull();
  });

  it('con más de 50 m de precisión avisa que es baja y da un consejo', () => {
    conPosicion({}, 80);

    expect(texto('.estado')).toBe('Precisión baja');
    expect(dom().querySelector('.estado')?.classList).toContain('baja');
    expect(texto('.consejo')).toContain('Sal a un lugar abierto');
  });

  it('altitud, velocidad y rumbo salen siempre, aunque el teléfono todavía no los dé', () => {
    conPosicion();
    expect(extras()).toEqual(['Altitud Sin datos', 'Velocidad Sin datos', 'Rumbo Sin datos']);

    conPosicion({ altitud: 51.6, velocidad: 10, rumbo: 45 });
    expect(extras()).toEqual(['Altitud 52 m', 'Velocidad 36 km/h', 'Rumbo 45° NE']);

    conPosicion({ altitud: 51.6, velocidad: null, rumbo: null });
    expect(extras()).toEqual(['Altitud 52 m', 'Velocidad Sin datos', 'Rumbo Sin datos']);
  });

  it('con el sensor apagado ofrece Configuración para activarlo', () => {
    conPosicion();

    dom().querySelector<HTMLElement>('.gestionar-acceso')!.click();

    expect(navegar).toHaveBeenLastCalledWith('/configuracion', {
      queryParams: { acceso: 'movimiento' },
    });
    expect(pedirPermisoMovimiento).not.toHaveBeenCalled();
  });

  it('si el iPhone olvidó el permiso del sensor, se activa aquí con un toque', async () => {
    TestBed.inject(PreferenciasPermisosService).cambiar('movimiento', true);
    fixture.detectChanges();
    expect(texto('.gestionar-acceso')).toBe('Activar');

    dom().querySelector<HTMLElement>('.gestionar-acceso')!.click();

    await vi.waitFor(() => expect(TestBed.inject(MovimientoService).activo()).toBe(true));
    expect(navegar).not.toHaveBeenCalled();
  });

  it('si la ubicación y el sensor funcionan, no manda a Configuración', async () => {
    await TestBed.inject(MovimientoService).activar(false);
    pagina.ionViewWillEnter();
    await fixture.whenStable();
    conPosicion();

    expect(dom().textContent).not.toContain('Configuración');
    pagina.ionViewWillLeave();
  });

  it('reanuda el sensor habilitado en Configuración y actualiza el GPS con una sacudida', async () => {
    const movimiento = TestBed.inject(MovimientoService);
    await movimiento.activar(false);
    pagina.ionViewWillEnter();
    await fixture.whenStable();
    conPosicion();
    expect(pedirPermisoMovimiento).toHaveBeenCalledOnce();
    expect(texto('.sensor-encabezado')).toContain('Esperando');
    expect(dom().querySelector('.estado-sensor')!.classList).toContain('esperando');
    expect(dom().querySelector('.estado-sensor')!.classList).not.toContain('sensor-activo');
    movimiento.sacudidasDetectadas.update((cantidad) => cantidad + 1);
    fixture.detectChanges();
    expect(ubicacion.vecesPedida).toBe(2);
    pagina.ionViewWillLeave();
  });

  it('muestra la aceleración total, sus unidades y el nombre de cada eje sin depender del GPS', async () => {
    const movimiento = TestBed.inject(MovimientoService);
    await movimiento.activar(false);
    pagina.ionViewWillEnter();
    await fixture.whenStable();
    movimiento.lectura.set({ x: 3, y: -4, z: 12 });
    fixture.detectChanges();

    expect(texto('.estado-sensor')).toBe('Activo');
    expect(dom().querySelector('.estado-sensor')!.classList).toContain('sensor-activo');
    expect(texto('.aceleracion-total')).toBe('13.0 m/s²');
    expect(
      Array.from(dom().querySelectorAll('.sensor-ejes dt')).map((dt) => dt.textContent?.trim()),
    ).toEqual(['X Lateral', 'Y Vertical', 'Z Profundidad']);
    expect(
      Array.from(dom().querySelectorAll('.sensor-ejes dd')).map((dd) => dd.textContent?.trim()),
    ).toEqual(['3.0', '-4.0', '12.0']);
    expect(texto('.sensor-explicacion')).toContain('gravedad');
    pagina.ionViewWillLeave();
  });

  it('mantiene estable la medición de la tarjeta durante tres segundos', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    try {
      const movimiento = TestBed.inject(MovimientoService);
      await movimiento.activar(false);
      pagina.ionViewWillEnter();
      await fixture.whenStable();
      movimiento.lectura.set({ x: 0, y: 0, z: 9.8 });
      fixture.detectChanges();
      expect(texto('.aceleracion-total')).toBe('9.8 m/s²');
      movimiento.lectura.set({ x: 0, y: 0, z: 15 });
      fixture.detectChanges();
      vi.advanceTimersByTime(2999);
      fixture.detectChanges();
      expect(texto('.aceleracion-total')).toBe('9.8 m/s²');
      vi.advanceTimersByTime(1);
      fixture.detectChanges();
      expect(texto('.aceleracion-total')).toBe('15.0 m/s²');
      pagina.ionViewWillLeave();
      fixture.detectChanges();
      expect(dom().querySelector('.aceleracion-total')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  describe('rastreo', () => {
    it('al entrar pide una lectura y empieza a seguir', async () => {
      pagina.ionViewWillEnter();
      await fixture.whenStable();

      expect(ubicacion.vecesPedida).toBe(1);
      expect(ubicacion.siguiendo()).toBe(true);
    });

    it('al salir deja de seguir', async () => {
      pagina.ionViewWillEnter();
      await fixture.whenStable();

      pagina.ionViewWillLeave();

      expect(ubicacion.siguiendo()).toBe(false);
    });

    it('si se vuelve a entrar, no deja dos seguimientos abiertos', async () => {
      pagina.ionViewWillEnter();
      await fixture.whenStable();
      pagina.ionViewWillLeave();
      pagina.ionViewWillEnter();
      await fixture.whenStable();

      expect(ubicacion.seguimientos.filter((s) => s.activo)).toHaveLength(1);
    });

    it('sin permiso no empieza a seguir', async () => {
      ubicacion.estado.set('sin-permiso');

      pagina.ionViewWillEnter();
      await fixture.whenStable();

      expect(ubicacion.seguimientos).toHaveLength(0);
    });

    it('si sales antes de que se resuelva el permiso, no empieza a seguir', async () => {
      pagina.ionViewWillEnter();
      pagina.ionViewWillLeave();
      await fixture.whenStable();

      expect(ubicacion.seguimientos).toHaveLength(0);
    });
  });

  describe('cuando algo falla', () => {
    it.each([
      ['sin-permiso', 'Falta el permiso'],
      ['apagada', 'apagada'],
      ['sin-senal', 'No pudimos encontrar'],
      ['error', 'Algo falló'],
    ] as const)('%s muestra el aviso en vez de los datos', (estado, titulo) => {
      conPosicion();
      ubicacion.estado.set(estado);
      fixture.detectChanges();

      expect(texto('app-problema-ubicacion h2')).toContain(titulo);
      expect(dom().querySelector('.datos')).toBeNull();
    });

    it('«Intentar de nuevo» vuelve a pedir la ubicación', async () => {
      ubicacion.estado.set('sin-senal');
      fixture.detectChanges();

      (dom().querySelector('app-problema-ubicacion ion-button') as HTMLElement).click();
      await fixture.whenStable();

      expect(ubicacion.vecesPedida).toBe(1);
    });
  });

  it('los íconos no se anuncian como imágenes sin nombre', () => {
    conPosicion();

    expect(iconosSinOcultar(dom())).toEqual([]);
  });
});
