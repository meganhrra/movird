import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import {
  ESPERA_ENTRE_PETICIONES_MS,
  Ruta,
  RutaService,
  TIEMPO_MAXIMO_RUTA_MS,
} from './ruta.service';

const DESDE = { lat: 19.453, lng: -70.693 };
const HASTA = { lat: 19.45003, lng: -70.69638 };
const URL_RUTA = `${environment.rutasUrl}/route/v1/driving/-70.693,19.453;-70.69638,19.45003`;

const respuestaOk = {
  code: 'Ok',
  routes: [
    {
      distance: 1069.4,
      duration: 106.6,
      geometry: {
        coordinates: [
          [-70.692903, 19.452765],
          [-70.69638, 19.450032],
        ],
      },
      legs: [
        {
          steps: [
            {
              name: 'Avenida Las Carreras',
              distance: 455,
              duration: 56.7,
              maneuver: {
                type: 'turn',
                modifier: 'slight right',
                location: [-70.693364, 19.452557],
              },
            },
            {
              name: '',
              distance: 40,
              duration: 6,
              maneuver: {
                type: 'roundabout',
                modifier: 'right',
                exit: 2,
                location: [-70.69, 19.45],
              },
            },
            {
              name: 'Calle del Sol',
              distance: 0,
              duration: 0,
              maneuver: { type: 'arrive', location: [-70.69638, 19.450032] },
            },
          ],
        },
      ],
    },
  ],
};

describe('RutaService', () => {
  let servicio: RutaService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    servicio = TestBed.inject(RutaService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  const pedir = () => http.expectOne((r) => r.url === URL_RUTA);

  it('pide la ruta en carro, con longitud y latitud, la línea completa y los pasos', async () => {
    const ruta = servicio.calcular(DESDE, HASTA);
    const peticion = pedir();
    expect(peticion.request.params.get('overview')).toBe('full');
    expect(peticion.request.params.get('geometries')).toBe('geojson');
    expect(peticion.request.params.get('steps')).toBe('true');
    peticion.flush(respuestaOk);
    await ruta;
  });

  it('convierte la respuesta: puntos con lat y lng, y cada paso con su maniobra', async () => {
    const ruta = servicio.calcular(DESDE, HASTA);
    pedir().flush(respuestaOk);

    expect(await ruta).toEqual<Ruta>({
      linea: [
        { lat: 19.452765, lng: -70.692903 },
        { lat: 19.450032, lng: -70.69638 },
      ],
      distancia: 1069.4,
      duracion: 106.6,
      pasos: [
        {
          tipo: 'turn',
          modificador: 'slight right',
          salida: null,
          calle: 'Avenida Las Carreras',
          punto: { lat: 19.452557, lng: -70.693364 },
          distancia: 455,
          duracion: 56.7,
        },
        {
          tipo: 'roundabout',
          modificador: 'right',
          salida: 2,
          calle: '',
          punto: { lat: 19.45, lng: -70.69 },
          distancia: 40,
          duracion: 6,
        },
        {
          tipo: 'arrive',
          modificador: null,
          salida: null,
          calle: 'Calle del Sol',
          punto: { lat: 19.450032, lng: -70.69638 },
          distancia: 0,
          duracion: 0,
        },
      ],
    });
  });

  it('sin camino entre los dos puntos da null', async () => {
    const ruta = servicio.calcular(DESDE, HASTA);
    pedir().flush({ code: 'NoRoute', routes: [] });

    expect(await ruta).toBeNull();
  });

  it('si el servidor falla da null', async () => {
    const ruta = servicio.calcular(DESDE, HASTA);
    pedir().flush('Too many requests', { status: 429, statusText: 'Too Many Requests' });

    expect(await ruta).toBeNull();
  });

  it('si el servidor no responde a tiempo da null', async () => {
    vi.useFakeTimers();
    const ruta = servicio.calcular(DESDE, HASTA);
    const peticion = pedir();

    await vi.advanceTimersByTimeAsync(TIEMPO_MAXIMO_RUTA_MS);

    expect(await ruta).toBeNull();
    expect(peticion.cancelled).toBe(true);
  });

  it('deja al menos un segundo entre una petición y la siguiente', async () => {
    vi.useFakeTimers();
    const primera = servicio.calcular(DESDE, HASTA);
    pedir().flush(respuestaOk);
    await primera;

    const segunda = servicio.calcular(DESDE, HASTA);
    await vi.advanceTimersByTimeAsync(ESPERA_ENTRE_PETICIONES_MS - 1);
    http.expectNone((r) => r.url === URL_RUTA);

    await vi.advanceTimersByTimeAsync(1);
    pedir().flush(respuestaOk);
    expect(await segunda).not.toBeNull();
  });

  it('después de un segundo sin pedir nada, la siguiente sale enseguida', async () => {
    vi.useFakeTimers();
    const primera = servicio.calcular(DESDE, HASTA);
    pedir().flush(respuestaOk);
    await primera;

    await vi.advanceTimersByTimeAsync(ESPERA_ENTRE_PETICIONES_MS);
    const segunda = servicio.calcular(DESDE, HASTA);
    pedir().flush(respuestaOk);
    expect(await segunda).not.toBeNull();
  });
});
