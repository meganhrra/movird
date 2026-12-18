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
      ],
    });
    fixture = TestBed.createComponent(ComoLlegarPage);
    fixture.componentRef.setInput('id', '2');
    fixture.detectChanges();
  });

  it('muestra el parqueo y la distancia en línea recta', () => {
    const ubicacion = TestBed.inject(UbicacionService) as unknown as UbicacionFalsa;
    // Calle del Sol queda a unos 196 m de este punto
    ubicacion.posicion.set(posicionDePrueba({ lat: 19.4505, lng: -70.6965 }));
    fixture.detectChanges();

    expect(pagina().querySelector('h1')?.textContent?.trim()).toBe('Parqueo Calle del Sol');
    expect(pagina().querySelector('.distancia')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      '200 m de ti, en línea recta',
    );
  });

  it('sin ubicación no muestra una distancia inventada', () => {
    expect(pagina().querySelector('.distancia')).toBeNull();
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
});
