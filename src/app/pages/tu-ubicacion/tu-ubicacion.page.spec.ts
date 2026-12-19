import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { UbicacionService, type Posicion } from '../../services/ubicacion.service';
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
    TestBed.configureTestingModule({
      imports: [TuUbicacionPageModule],
      providers: [
        provideRouter([]),
        proveerAlmacenamientoFalso(),
        proveerUbicacionFalsa(),
        proveerBluetoothFalso(new PluginBluetoothFalso()),
      ],
    });
    ubicacion = TestBed.inject(UbicacionService) as unknown as UbicacionFalsa;
    fixture = TestBed.createComponent(TuUbicacionPage);
    pagina = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('mientras no hay posición dice que está buscando', () => {
    expect(texto('.buscando')).toBe('Buscando tu ubicación…');
    expect(dom().querySelector('.datos')).toBeNull();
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

  it('altitud, velocidad y rumbo salen solo cuando el teléfono los da', () => {
    conPosicion();
    expect(dom().querySelector('.extras')).toBeNull();

    conPosicion({ altitud: 51.6, velocidad: 10, rumbo: 45 });
    expect(extras()).toEqual(['Altitud 52 m', 'Velocidad 36 km/h', 'Rumbo 45° NE']);

    conPosicion({ altitud: 51.6, velocidad: null, rumbo: null });
    expect(extras()).toEqual(['Altitud 52 m']);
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
      ['sin-permiso', 'necesita permiso'],
      ['apagada', 'apagada'],
      ['sin-senal', 'No pudimos encontrar'],
      ['error', 'No pudimos obtener'],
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
