import { rutaDePrueba } from '../testing/ruta-falsa';
import { posicionDePrueba } from '../testing/ubicacion-falsa';
import { distanciaMetros } from './geo';
import {
  FUERA_DE_RUTA_M,
  OTROS_CERCA_MAXIMO,
  RADIO_LLEGADA_M,
  avanceEnRuta,
  fueraDeRuta,
  llegaste,
  otrosCerca,
} from './navegacion';
import { Coordenadas, PARQUEOS, Parqueo, buscarParqueo } from './parqueos';

const ruta = rutaDePrueba();
const [salida, carreras, duarte, final, llegada] = ruta.pasos.map((p) => p.punto);

// Punto a tantos metros antes de b, sobre la línea recta de a a b
const antesDe = (a: Coordenadas, b: Coordenadas, metros: number): Coordenadas => {
  const t = 1 - metros / distanciaMetros(a, b);
  return { lat: a.lat + t * (b.lat - a.lat), lng: a.lng + t * (b.lng - a.lng) };
};

describe('avanceEnRuta', () => {
  it('a 200 m del giro a la Duarte, la próxima maniobra es ese giro', () => {
    const tu = antesDe(carreras, duarte, 200);
    const avance = avanceEnRuta(ruta, tu);

    expect(avance.paso.calle).toBe('Avenida Juan Pablo Duarte');
    expect(avance.indice).toBe(2);
    expect(avance.hastaElPaso).toBeCloseTo(200, 0);
    expect(avance.lejos).toBeLessThan(1);
  });

  it('lo que falta es el resto de la ruta, y el tiempo sale de cada paso', () => {
    const tu = antesDe(carreras, duarte, 200);
    const avance = avanceEnRuta(ruta, tu);
    const tramoCarreras = distanciaMetros(carreras, duarte);

    expect(avance.restante).toBeCloseTo(
      200 + distanciaMetros(duarte, final) + distanciaMetros(final, llegada),
      0,
    );
    // 200 m de los de Las Carreras (56.7 s en total) + la Duarte (30.7 s) + Calle del Sol (13.8 s)
    expect(avance.duracionRestante).toBeCloseTo((200 / tramoCarreras) * 56.7 + 30.7 + 13.8, 1);
  });

  it('al salir, la próxima maniobra es el primer giro y no la salida', () => {
    const avance = avanceEnRuta(ruta, salida);

    expect(avance.paso.tipo).toBe('turn');
    expect(avance.paso.calle).toBe('Avenida Las Carreras');
    expect(avance.hastaElPaso).toBeCloseTo(distanciaMetros(salida, carreras), 0);
    expect(avance.duracionRestante).toBeCloseTo(ruta.duracion, 1);
  });

  it('después del último giro solo queda llegar', () => {
    const avance = avanceEnRuta(ruta, antesDe(final, llegada, 50));

    expect(avance.paso.tipo).toBe('arrive');
    expect(avance.hastaElPaso).toBeCloseTo(50, 0);
  });

  it('el camino que falta empieza en el punto de la ruta más cercano a ti', () => {
    const tu = antesDe(carreras, duarte, 200);
    const avance = avanceEnRuta(ruta, tu);

    expect(avance.camino[0].lat).toBeCloseTo(tu.lat, 6);
    expect(avance.camino[0].lng).toBeCloseTo(tu.lng, 6);
    expect(avance.camino.slice(1)).toEqual([duarte, final, llegada]);
  });

  it('dice qué tan lejos de la ruta estás', () => {
    // 0.001° de latitud son unos 111 m al norte de la Duarte
    const tu = { lat: duarte.lat + 0.001, lng: duarte.lng };

    expect(avanceEnRuta(ruta, tu).lejos).toBeGreaterThan(100);
  });
});

describe('fueraDeRuta', () => {
  const avance = (lejos: number) => ({ ...avanceEnRuta(ruta, salida), lejos });

  it('te saliste si estás más lejos de la ruta que el margen', () => {
    expect(fueraDeRuta(avance(FUERA_DE_RUTA_M + 1), 10)).toBe(true);
    expect(fueraDeRuta(avance(FUERA_DE_RUTA_M), 10)).toBe(false);
  });

  it('con un GPS poco preciso, el margen es la precisión', () => {
    expect(fueraDeRuta(avance(60), 80)).toBe(false);
    expect(fueraDeRuta(avance(90), 80)).toBe(true);
  });
});

describe('llegaste', () => {
  const parqueo = { lat: 19.45003, lng: -70.69638 };
  // 0.0001° de latitud son unos 11 m
  const aMetros = (metros: number, velocidad: number | null) => ({
    ...posicionDePrueba({ lat: parqueo.lat + (metros / 11.1) * 0.0001, lng: parqueo.lng }),
    velocidad,
  });

  it('dentro del radio y despacio, llegaste', () => {
    expect(llegaste(aMetros(30, 2), parqueo)).toBe(true);
  });

  it('pasar frente al parqueo en el carro no cuenta', () => {
    expect(llegaste(aMetros(30, 8), parqueo)).toBe(false);
  });

  it('fuera del radio no cuenta, aunque estés parado', () => {
    expect(llegaste(aMetros(RADIO_LLEGADA_M + 10, 0), parqueo)).toBe(false);
    expect(llegaste(aMetros(RADIO_LLEGADA_M + 10, null), parqueo)).toBe(false);
  });

  it('sin velocidad, dentro del radio no se sabe todavía', () => {
    expect(llegaste(aMetros(30, null), parqueo)).toBeNull();
  });
});

describe('otrosCerca', () => {
  const centro = buscarParqueo(1) as Parqueo;
  // Un martes a las 3:00 p. m.
  const tarde = new Date(2026, 11, 15, 15, 0);

  it('da los abiertos a menos de 1 km, del más cercano al más lejano, sin el tuyo', () => {
    const cerca = otrosCerca(PARQUEOS, centro.coordenadas, centro, tarde);

    expect(cerca.length).toBeGreaterThan(0);
    expect(cerca.length).toBeLessThanOrEqual(OTROS_CERCA_MAXIMO);
    expect(cerca.map((c) => c.parqueo.id)).not.toContain(centro.id);
    expect(cerca.every((c) => c.metros <= 1000)).toBe(true);
    const metros = cerca.map((c) => c.metros);
    expect(metros).toEqual([...metros].sort((a, b) => a - b));
  });

  it('deja fuera los que están cerrados', () => {
    const cerrado = { ...centro, id: 99, abre: 7, cierra: 17, coordenadas: centro.coordenadas };
    const noche = new Date(2026, 11, 15, 21, 0);

    expect(otrosCerca([centro, cerrado], centro.coordenadas, centro, noche)).toEqual([]);
    expect(otrosCerca([centro, cerrado], centro.coordenadas, centro, tarde)).toEqual([
      { parqueo: cerrado, metros: 0 },
    ]);
  });

  it('deja fuera los que están a más de 1 km', () => {
    const lejos = {
      ...centro,
      id: 99,
      coordenadas: { lat: centro.coordenadas.lat + 0.01, lng: centro.coordenadas.lng },
    };

    expect(otrosCerca([centro, lejos], centro.coordenadas, centro, tarde)).toEqual([]);
  });

  it('da como máximo tres', () => {
    const copias = [2, 3, 4, 5].map((id) => ({ ...centro, id }));

    expect(otrosCerca([centro, ...copias], centro.coordenadas, centro, tarde)).toHaveLength(3);
  });
});
