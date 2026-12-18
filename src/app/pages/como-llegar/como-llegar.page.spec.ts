import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ToastController } from '@ionic/angular/lazy';
import { UbicacionService } from '../../services/ubicacion.service';
import { iconosSinOcultar } from '../../testing/accesibilidad';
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
  const crearAviso = vi.fn();
  const pagina = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    crearAviso.mockReset().mockResolvedValue({ present: async () => undefined });
    TestBed.configureTestingModule({
      imports: [ComoLlegarPageModule],
      providers: [
        provideRouter([]),
        proveerUbicacionFalsa(),
        { provide: ToastController, useValue: { create: crearAviso } },
        proveerUbicacionFalsa(),
      ],
    });
    ubicacion = TestBed.inject(UbicacionService) as unknown as UbicacionFalsa;
    fixture = TestBed.createComponent(ComoLlegarPage);
    fixture.componentRef.setInput('id', '2');
    fixture.detectChanges();
  });

  const distancia = () =>
    pagina().querySelector('.distancia')?.textContent?.replace(/\s+/g, ' ').trim();

  it('muestra el parqueo y lo que mide la línea recta desde ti', () => {
    // Desde Parqueo Centro hasta Calle del Sol hay 171 m
    ubicacion.posicion.set(posicionDePrueba({ lat: 19.45003, lng: -70.69638 }, 12));
    fixture.detectChanges();

    expect(pagina().querySelector('h1')?.textContent?.trim()).toBe('Parqueo Calle del Sol');
    expect(distancia()).toBe('170 m de ti, en línea recta');
  });

  it('mientras busca tu ubicación lo dice', () => {
    ubicacion.estado.set('buscando');
    fixture.detectChanges();

    expect(distancia()).toBe('Buscando dónde estás…');
  });

  it('sin tu ubicación no inventa una distancia', () => {
    ubicacion.estado.set('sin-permiso');
    fixture.detectChanges();

    expect(distancia()).toBe('Activa tu ubicación para ver la distancia.');
  });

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

  it('«Seguir en MoviRD» todavía no navega: avisa que viene pronto', async () => {
    const boton = pagina().querySelector<HTMLElement>('.seguir')!;
    expect(boton.textContent?.trim()).toBe('Seguir en MoviRD');

    await fixture.componentInstance.seguir();

    expect(crearAviso).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Muy pronto podrás seguir la ruta aquí.' }),
    );
  });

  it('sigue tu ubicación solo mientras se ve la pantalla', () => {
    fixture.componentInstance.ionViewWillEnter();
    expect(ubicacion.siguiendo()).toBe(true);

    fixture.componentInstance.ionViewWillLeave();
    expect(ubicacion.siguiendo()).toBe(false);
  });

  it('el mapa muestra tu punto y la línea recta hasta el parqueo', () => {
    ubicacion.posicion.set(posicionDePrueba({ lat: 19.452, lng: -70.6937 }, 12));
    fixture.detectChanges();

    expect(pagina().querySelector('app-mapa-parqueo .punto-usuario')).not.toBeNull();
    expect(pagina().querySelector('app-mapa-parqueo path.linea-recta')).not.toBeNull();
  });
});
