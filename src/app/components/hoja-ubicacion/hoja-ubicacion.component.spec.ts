import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { UbicacionService } from '../../services/ubicacion.service';
import {
  UbicacionFalsa,
  posicionDePrueba,
  proveerUbicacionFalsa,
} from '../../testing/ubicacion-falsa';
import { HojaUbicacionComponent } from './hoja-ubicacion.component';

// El contenido de la hoja solo existe cuando Ionic la abre, y eso no pasa en jsdom.
// Aquí se prueba lo que la hoja decide; lo visual se revisa con capturas
describe('HojaUbicacionComponent', () => {
  let fixture: ComponentFixture<HojaUbicacionComponent>;
  let ubicacion: UbicacionFalsa;

  type Interno = {
    latitud(): string;
    longitud(): string;
    precision(): string;
    enPalabras(): string;
    estadoTexto(): string;
    verMas(): void;
  };
  const hoja = () => fixture.componentInstance as unknown as Interno;

  async function abrir(abierta: boolean) {
    fixture.componentRef.setInput('abierta', abierta);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), proveerUbicacionFalsa()],
    });
    ubicacion = TestBed.inject(UbicacionService) as unknown as UbicacionFalsa;
    fixture = TestBed.createComponent(HojaUbicacionComponent);
  });

  it('cerrada no sigue la ubicación', async () => {
    await abrir(false);

    expect(ubicacion.seguimientos).toHaveLength(0);
  });

  it('sigue la ubicación mientras está abierta y deja de seguirla al cerrarse', async () => {
    await abrir(true);
    expect(ubicacion.siguiendo()).toBe(true);

    await abrir(false);

    expect(ubicacion.siguiendo()).toBe(false);
  });

  it('deja de seguir si se destruye abierta', async () => {
    await abrir(true);

    fixture.destroy();

    expect(ubicacion.siguiendo()).toBe(false);
  });

  it('muestra latitud, longitud y precisión de la posición actual', async () => {
    ubicacion.posicion.set(posicionDePrueba({ lat: 19.45003, lng: -70.69638 }, 12));
    ubicacion.estado.set('en-vivo');
    await abrir(true);

    expect(hoja().latitud()).toBe('19.45003° N');
    expect(hoja().longitud()).toBe('70.69638° O');
    expect(hoja().precision()).toBe('±12 m');
    expect(hoja().enPalabras()).toBe('Estás en algún punto dentro de 12 m');
  });

  it('mientras no hay posición muestra rayas y no un 0', async () => {
    await abrir(true);

    expect(hoja().latitud()).toBe('—');
    expect(hoja().longitud()).toBe('—');
  });

  it('la píldora dice «En vivo» con la hora, o «Precisión baja» si pasa de 50 m', async () => {
    const hace3s = Date.now() - 3000;
    ubicacion.posicion.set({ ...posicionDePrueba({ lat: 19.45, lng: -70.69 }, 8), hora: hace3s });
    ubicacion.estado.set('en-vivo');
    await abrir(true);
    expect(hoja().estadoTexto()).toBe('En vivo · hace 3 s');

    ubicacion.posicion.set({ ...posicionDePrueba({ lat: 19.45, lng: -70.69 }, 80), hora: hace3s });

    expect(hoja().estadoTexto()).toBe('Precisión baja');
  });

  it('«Ver más» cierra la hoja y abre Tu ubicación', async () => {
    const cerrar = vi.fn();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture.componentInstance.cerrar.subscribe(cerrar);
    await abrir(true);

    hoja().verMas();

    expect(cerrar).toHaveBeenCalled();
    expect(navegar).toHaveBeenCalledWith(['/tu-ubicacion']);
  });
});
