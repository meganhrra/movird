import { TestBed } from '@angular/core/testing';
import { AlmacenamientoFalso, proveerAlmacenamientoFalso } from '../testing/almacenamiento-falso';
import { AlmacenamientoService } from './almacenamiento.service';
import { FavoritosService } from './favoritos.service';

describe('FavoritosService', () => {
  let almacenamiento: AlmacenamientoFalso;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [proveerAlmacenamientoFalso()] });
    almacenamiento = TestBed.inject(AlmacenamientoService) as unknown as AlmacenamientoFalso;
  });

  it('usa los favoritos de demostración la primera vez', async () => {
    const servicio = TestBed.inject(FavoritosService);
    await servicio.cargado;

    expect(servicio.lista().map((p) => p.id)).toEqual([1, 2, 3]);
  });

  it('carga los favoritos guardados al abrir la app', async () => {
    almacenamiento.datos.set('favoritos', [4]);
    const servicio = TestBed.inject(FavoritosService);
    await servicio.cargado;

    expect(servicio.esFavorito(4)).toBe(true);
    expect(servicio.esFavorito(1)).toBe(false);
  });

  it('guarda cada cambio en el almacenamiento', async () => {
    const servicio = TestBed.inject(FavoritosService);

    await servicio.cambiar(5, true);
    await servicio.cambiar(1, false);

    expect(almacenamiento.datos.get('favoritos')).toEqual([2, 3, 5]);
  });

  it('mantiene el orden del catálogo al volver a agregar un parqueo', async () => {
    const servicio = TestBed.inject(FavoritosService);

    await servicio.cambiar(2, false);
    await servicio.cambiar(2, true);

    expect(servicio.lista().map((p) => p.id)).toEqual([1, 2, 3]);
  });
});
