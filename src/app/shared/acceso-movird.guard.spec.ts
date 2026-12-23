import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { REINICIAR_APP, SesionService } from '../services/sesion.service';
import { proveerAlmacenamientoFalso } from '../testing/almacenamiento-falso';
import { accesoMovird } from './acceso-movird.guard';

describe('accesoMovird', () => {
  beforeEach(() => {
    localStorage.removeItem('movird.invitado');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        proveerAlmacenamientoFalso(),
        { provide: REINICIAR_APP, useValue: () => undefined },
      ],
    });
  });

  afterEach(() => localStorage.removeItem('movird.invitado'));

  const revisar = () =>
    TestBed.runInInjectionContext(() =>
      accesoMovird({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );

  it('espera la elección de explorar antes de acceder a las pantallas internas', () => {
    expect(TestBed.inject(Router).serializeUrl(revisar() as UrlTree)).toBe('/bienvenida');
    TestBed.inject(SesionService).explorar();
    expect(revisar()).toBe(true);
  });

  it('recupera la elección local de explorar cuando se vuelve a abrir la app', () => {
    localStorage.setItem('movird.invitado', 'true');
    expect(revisar()).toBe(true);
  });

  it('salir elimina la elección y devuelve las rutas internas a Bienvenida', async () => {
    const sesion = TestBed.inject(SesionService);
    sesion.explorar();
    await sesion.salir();
    expect(localStorage.getItem('movird.invitado')).toBeNull();
    expect(TestBed.inject(Router).serializeUrl(revisar() as UrlTree)).toBe('/bienvenida');
  });
});
