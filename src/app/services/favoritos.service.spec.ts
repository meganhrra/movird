import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { AlmacenamientoFalso, proveerAlmacenamientoFalso } from '../testing/almacenamiento-falso';
import { RedFalsa, proveerRedFalsa } from '../testing/red-falsa';
import { AlmacenamientoService } from './almacenamiento.service';
import { FavoritosService } from './favoritos.service';
import { NetworkService } from './network.service';
import { SincronizacionService } from './sincronizacion.service';

describe('FavoritosService', () => {
  let almacenamiento: AlmacenamientoFalso;
  let red: RedFalsa;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        proveerAlmacenamientoFalso(),
        proveerRedFalsa(),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    almacenamiento = TestBed.inject(AlmacenamientoService) as unknown as AlmacenamientoFalso;
    red = TestBed.inject(NetworkService) as unknown as RedFalsa;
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

  it('sin conexión anota el cambio en la cola de pendientes', async () => {
    red.conectado.set(false);
    const servicio = TestBed.inject(FavoritosService);

    await servicio.cambiar(4, true);

    expect(TestBed.inject(SincronizacionService).pendientes()).toEqual({
      favoritos: { 4: true },
    });
  });

  it('con internet envía el cambio a Firebase enseguida', async () => {
    const servicio = TestBed.inject(FavoritosService);
    const http = TestBed.inject(HttpTestingController);

    await servicio.cambiar(4, true);
    await vi.waitFor(() => {
      const peticion = http.expectOne(`${environment.firebaseUrl}/favoritos.json`);
      expect(peticion.request.body).toEqual({ 4: true });
      peticion.flush({ 4: true });
    });
  });

  it('avisa si el cambio se hizo sin conexión', async () => {
    const servicio = TestBed.inject(FavoritosService);

    expect(await servicio.cambiar(4, true)).toEqual({ sinConexion: false });

    red.conectado.set(false);
    expect(await servicio.cambiar(5, true)).toEqual({ sinConexion: true });
  });
});
