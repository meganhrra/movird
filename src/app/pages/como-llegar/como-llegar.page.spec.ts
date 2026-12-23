import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NavController } from '@ionic/angular/lazy';
import { UbicacionService } from '../../services/ubicacion.service';
import { iconosSinOcultar } from '../../testing/accesibilidad';
import { RutaFalsa, proveerRutaFalsa } from '../../testing/ruta-falsa';
import {
  UbicacionFalsa,
  posicionDePrueba,
  proveerUbicacionFalsa,
} from '../../testing/ubicacion-falsa';
import { ComoLlegarPage } from './como-llegar.page';
import { ComoLlegarPageModule } from './como-llegar.module';

describe('ComoLlegarPage', () => {
  let fixture: ComponentFixture<ComoLlegarPage>;
  let ubicacion: UbicacionFalsa;
  let rutas: RutaFalsa;
  const pagina = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    rutas = new RutaFalsa();
    TestBed.configureTestingModule({
      imports: [ComoLlegarPageModule],

      providers: [provideRouter([]), proveerUbicacionFalsa(), proveerRutaFalsa(rutas)],
    });
    ubicacion = TestBed.inject(UbicacionService) as unknown as UbicacionFalsa;
    fixture = TestBed.createComponent(ComoLlegarPage);
    fixture.componentRef.setInput('id', '2');
    fixture.detectChanges();
  });

  const distancia = () =>
    pagina().querySelector('.distancia')?.textContent?.replace(/\s+/g, ' ').trim();

  // Deja que llegue la respuesta de la ruta y que la pantalla la muestre
  const conPosicion = async (lat: number, lng: number) => {
    ubicacion.posicion.set(posicionDePrueba({ lat, lng }, 12));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  it('muestra el parqueo y, con la ruta por calles, el tiempo y lo que mide', async () => {
    await conPosicion(19.453, -70.693);

    expect(pagina().querySelector('h1')?.textContent?.trim()).toBe('Parqueo Calle del Sol');
    expect(distancia()).toBe('2 min 1.1 km por calles');
    expect(rutas.pedidas).toEqual([
      { desde: { lat: 19.453, lng: -70.693 }, hasta: { lat: 19.44985, lng: -70.69476 } },
    ]);
  });

  it('pide la ruta una sola vez aunque te muevas', async () => {
    await conPosicion(19.453, -70.693);
    await conPosicion(19.4525, -70.6935);

    expect(rutas.pedidas).toHaveLength(1);
  });

  it('al volver a la pantalla la pide otra vez, desde donde estés', async () => {
    await conPosicion(19.453, -70.693);
    fixture.componentInstance.ionViewWillLeave();
    fixture.componentInstance.ionViewWillEnter();
    await conPosicion(19.4525, -70.6935);

    expect(rutas.pedidas.map((p) => p.desde)).toEqual([
      { lat: 19.453, lng: -70.693 },
      { lat: 19.4525, lng: -70.6935 },
    ]);
  });

  it('si no se pudo cargar la ruta, muestra lo que mide la línea recta', async () => {
    rutas.respuesta = null;
    // Desde Parqueo Centro hasta Calle del Sol hay 171 m
    await conPosicion(19.45003, -70.69638);

    expect(distancia()).toBe('170 m de ti, en línea recta');
    expect(pagina().querySelector('app-mapa-parqueo path.linea-recta')).not.toBeNull();
    expect(pagina().querySelector('app-mapa-parqueo path.ruta')).toBeNull();
  });

  it('mientras busca tu ubicación lo dice', () => {
    ubicacion.estado.set('buscando');
    fixture.detectChanges();

    expect(distancia()).toBe('Buscando dónde estás…');
  });

  it('sin tu ubicación no inventa una distancia', () => {
    ubicacion.estado.set('sin-permiso');
    fixture.detectChanges();

    expect(distancia()).toBe('Falta tu ubicación. Configuración');
  });

  it.each(['sin-senal', 'error'] as const)(
    'con %s ofrece intentar de nuevo, porque Configuración no lo resuelve',
    (estado) => {
      ubicacion.estado.set(estado);
      fixture.detectChanges();

      expect(distancia()).toContain('No pudimos encontrarte.');
      const boton = pagina().querySelector<HTMLElement>('.distancia ion-button')!;
      expect(boton.textContent?.trim()).toBe('Intentar de nuevo');
      const antes = ubicacion.vecesPedida;
      boton.click();
      expect(ubicacion.vecesPedida).toBe(antes + 1);
    },
  );

  it('abre la ruta en Google Maps y en Waze hacia las coordenadas del parqueo', () => {
    const [googleMaps, waze] = Array.from(
      pagina().querySelectorAll<HTMLIonButtonElement>('.apps ion-button'),
    );

    expect(googleMaps.href).toContain('destination=19.44985%2C-70.69476');
    expect(waze.href).toContain('ll=19.44985%2C-70.69476');
  });

  it('los íconos no se anuncian como imágenes sin nombre', () => {
    expect(iconosSinOcultar(pagina())).toEqual([]);
  });

  it('«Seguir en MoviRD» abre Siguiendo para este parqueo', async () => {
    const navegar = vi
      .spyOn(TestBed.inject(NavController), 'navigateForward')
      .mockResolvedValue(true);
    const boton = pagina().querySelector<HTMLElement>('.seguir')!;

    boton.click();

    expect(boton.textContent?.trim()).toBe('Seguir en MoviRD');
    await fixture.whenStable();
    expect(navegar).toHaveBeenCalledWith(['/parqueo', 2, 'siguiendo']);
  });

  it('al bajar la hoja se esconden las otras apps, no «Seguir en MoviRD»', () => {
    pagina().querySelector<HTMLElement>('app-agarradera-hoja button')!.click();
    fixture.detectChanges();

    const plegable = pagina().querySelector('.plegable')!;
    expect(plegable.hasAttribute('inert')).toBe(true);
    expect(plegable.querySelector('.apps')).not.toBeNull();
    expect(plegable.querySelector('.seguir')).toBeNull();
  });

  it('sigue tu ubicación solo mientras se ve la pantalla', () => {
    fixture.componentInstance.ionViewWillEnter();
    expect(ubicacion.siguiendo()).toBe(true);

    fixture.componentInstance.ionViewWillLeave();
    expect(ubicacion.siguiendo()).toBe(false);
  });

  it('el mapa muestra tu punto y la ruta por calles hasta el parqueo', async () => {
    await conPosicion(19.452, -70.6937);

    expect(pagina().querySelector('app-mapa-parqueo .punto-usuario')).not.toBeNull();
    expect(pagina().querySelector('app-mapa-parqueo path.ruta')).not.toBeNull();
    expect(pagina().querySelector('app-mapa-parqueo path.linea-recta')).toBeNull();
  });
});
