import { TestBed } from '@angular/core/testing';
import { AlmacenamientoFalso, proveerAlmacenamientoFalso } from '../testing/almacenamiento-falso';
import { AlmacenamientoService } from './almacenamiento.service';
import { REINICIAR_APP, SesionService } from './sesion.service';

describe('SesionService', () => {
  const reiniciar = vi.fn();
  afterEach(() => localStorage.clear());

  it('al salir borra todo lo de MoviRD y vuelve a empezar', async () => {
    localStorage.setItem('movird.permisos', '{"ubicacion":false}');
    localStorage.setItem('movird.apariencia', 'oscuro');
    localStorage.setItem('otra-pagina', 'se queda');
    TestBed.configureTestingModule({
      providers: [proveerAlmacenamientoFalso(), { provide: REINICIAR_APP, useValue: reiniciar }],
    });
    const sesion = TestBed.inject(SesionService);
    const almacenamiento = TestBed.inject(AlmacenamientoService) as unknown as AlmacenamientoFalso;
    await almacenamiento.guardar('favoritos', [1, 2]);
    sesion.explorar();

    await sesion.salir();

    expect(almacenamiento.datos.size).toBe(0);
    expect(Object.keys(localStorage)).toEqual(['otra-pagina']);
    expect(sesion.puedeEntrar()).toBe(false);
    expect(reiniciar).toHaveBeenCalledOnce();
  });
});
