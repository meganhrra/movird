import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { AlmacenamientoFalso, proveerAlmacenamientoFalso } from '../testing/almacenamiento-falso';
import { RedFalsa, proveerRedFalsa } from '../testing/red-falsa';
import { AlmacenamientoService } from './almacenamiento.service';
import { NetworkService } from './network.service';
import { ESPERA_INICIAL_MS, SincronizacionService } from './sincronizacion.service';

const URL_FAVORITOS = `${environment.firebaseUrl}/favoritos.json`;

// Deja correr las promesas pendientes (guardar en el almacenamiento, esperar la respuesta, etc.)
const terminarTareas = async () => {
  for (let i = 0; i < 20; i++) {
    await Promise.resolve();
  }
};

describe('SincronizacionService', () => {
  let almacenamiento: AlmacenamientoFalso;
  let red: RedFalsa;
  let http: HttpTestingController;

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
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.useRealTimers();
    http.verify();
  });

  const crearServicio = async () => {
    const servicio = TestBed.inject(SincronizacionService);
    TestBed.tick();
    await servicio.cargado;
    await terminarTareas();
    return servicio;
  };

  describe('cola de pendientes', () => {
    beforeEach(() => red.conectado.set(false));

    it('guarda cada cambio pendiente, agrupado por tipo de dato', async () => {
      const servicio = await crearServicio();

      await servicio.agregar('favoritos', 4, true);
      await servicio.agregar('favoritos', 1, false);

      expect(servicio.pendientes()).toEqual({ favoritos: { 4: true, 1: false } });
      expect(almacenamiento.datos.get('pendientes')).toEqual({ favoritos: { 4: true, 1: false } });
    });

    it('si el mismo dato cambia varias veces, queda solo el último valor', async () => {
      const servicio = await crearServicio();

      await servicio.agregar('favoritos', 2, false);
      await servicio.agregar('favoritos', 2, true);
      await servicio.agregar('favoritos', 2, false);

      expect(servicio.pendientes()).toEqual({ favoritos: { 2: false } });
    });

    it('recupera los pendientes al abrir la app e ignora lo que no reconoce', async () => {
      almacenamiento.datos.set('pendientes', { favoritos: { 5: true }, 7: true });

      const servicio = await crearServicio();

      expect(servicio.pendientes()).toEqual({ favoritos: { 5: true } });
    });

    it('sin conexión no envía nada', async () => {
      const servicio = await crearServicio();
      await servicio.agregar('favoritos', 4, true);

      await servicio.sincronizar();

      http.expectNone(URL_FAVORITOS);
      expect(servicio.pendientes()).toEqual({ favoritos: { 4: true } });
    });
  });

  describe('envío a Firebase', () => {
    it('envía la cola con PATCH y la vacía cuando Firebase confirma', async () => {
      const servicio = await crearServicio();
      await servicio.agregar('favoritos', 4, true);

      const envio = servicio.sincronizar({ avisar: true });
      await terminarTareas();
      const peticion = http.expectOne(URL_FAVORITOS);
      expect(peticion.request.method).toBe('PATCH');
      expect(peticion.request.body).toEqual({ 4: true });
      peticion.flush({ 4: true });
      await envio;

      expect(servicio.pendientes()).toEqual({ favoritos: {} });
      expect(almacenamiento.datos.get('pendientes')).toEqual({ favoritos: {} });
      expect(servicio.ultimaSincronizacion()).not.toBeNull();
    });

    it('los cambios hechos con internet se envían sin avisar', async () => {
      const servicio = await crearServicio();
      await servicio.agregar('favoritos', 4, true);

      const envio = servicio.sincronizar();
      await terminarTareas();
      http.expectOne(URL_FAVORITOS).flush({ 4: true });
      await envio;

      expect(servicio.ultimaSincronizacion()).toBeNull();
    });

    it('un cambio hecho mientras se enviaba no se pierde', async () => {
      const servicio = await crearServicio();
      await servicio.agregar('favoritos', 4, true);

      const envio = servicio.sincronizar();
      await terminarTareas();
      const primera = http.expectOne(URL_FAVORITOS);

      await servicio.agregar('favoritos', 4, false);
      void servicio.sincronizar();
      primera.flush({ 4: true });
      await terminarTareas();

      // Al terminar el primer envío se manda solo, otra vez, el valor nuevo
      const segunda = http.expectOne(URL_FAVORITOS);
      expect(segunda.request.body).toEqual({ 4: false });
      segunda.flush({ 4: false });
      await envio;

      expect(servicio.pendientes()).toEqual({ favoritos: {} });
    });

    it('al volver la conexión envía lo pendiente y avisa', async () => {
      red.conectado.set(false);
      const servicio = await crearServicio();
      await servicio.agregar('favoritos', 3, false);

      red.conectado.set(true);
      TestBed.tick();
      await terminarTareas();
      http.expectOne(URL_FAVORITOS).flush({ 3: false });
      await terminarTareas();

      expect(servicio.pendientes()).toEqual({ favoritos: {} });
      expect(servicio.ultimaSincronizacion()).not.toBeNull();
    });

    it('al abrir la app con internet envía lo que quedó pendiente', async () => {
      almacenamiento.datos.set('pendientes', { favoritos: { 5: true } });

      TestBed.inject(SincronizacionService);
      TestBed.tick();
      await terminarTareas();

      const peticion = http.expectOne(URL_FAVORITOS);
      expect(peticion.request.body).toEqual({ 5: true });
      peticion.flush({ 5: true });
      await terminarTareas();
    });
  });

  describe('reintentos', () => {
    beforeEach(() => vi.useFakeTimers());

    const fallar = () =>
      http.expectOne(URL_FAVORITOS).flush(null, { status: 503, statusText: 'No disponible' });

    it('si el envío falla, los datos se quedan y se reintenta cada vez más espaciado', async () => {
      const servicio = await crearServicio();
      await servicio.agregar('favoritos', 4, true);

      void servicio.sincronizar();
      await terminarTareas();
      fallar();
      await terminarTareas();
      expect(servicio.pendientes()).toEqual({ favoritos: { 4: true } });

      // Primer reintento a los 5 s
      vi.advanceTimersByTime(ESPERA_INICIAL_MS - 1);
      await terminarTareas();
      http.expectNone(URL_FAVORITOS);
      vi.advanceTimersByTime(1);
      await terminarTareas();
      fallar();
      await terminarTareas();

      // El segundo, a los 10 s
      vi.advanceTimersByTime(ESPERA_INICIAL_MS * 2 - 1);
      await terminarTareas();
      http.expectNone(URL_FAVORITOS);
      vi.advanceTimersByTime(1);
      await terminarTareas();
      http.expectOne(URL_FAVORITOS).flush({ 4: true });
      await terminarTareas();

      expect(servicio.pendientes()).toEqual({ favoritos: {} });
    });

    it('si se pierde la conexión, cancela el reintento y espera a que vuelva', async () => {
      const servicio = await crearServicio();
      await servicio.agregar('favoritos', 4, true);

      void servicio.sincronizar();
      await terminarTareas();
      fallar();
      await terminarTareas();

      red.conectado.set(false);
      TestBed.tick();
      vi.advanceTimersByTime(ESPERA_INICIAL_MS * 10);
      await terminarTareas();

      http.expectNone(URL_FAVORITOS);
      expect(servicio.pendientes()).toEqual({ favoritos: { 4: true } });
    });
  });
});
