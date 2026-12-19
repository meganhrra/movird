import {
  textoAltitud,
  textoCoordenada,
  textoEstadoUbicacion,
  textoHaceTiempo,
  textoPrecision,
  textoPrecisionEnPalabras,
  textoRumbo,
  textoVelocidad,
} from './formato-ubicacion';

describe('textoCoordenada', () => {
  it('lleva el hemisferio en vez del signo', () => {
    expect(textoCoordenada(19.45003, 'lat')).toBe('19.45003° N');
    expect(textoCoordenada(-33.8688, 'lat')).toBe('33.86880° S');
    expect(textoCoordenada(-70.69638, 'lng')).toBe('70.69638° O');
    expect(textoCoordenada(2.35, 'lng')).toBe('2.35000° E');
  });
});

describe('precisión', () => {
  it('en número y en palabras', () => {
    expect(textoPrecision(12.4)).toBe('±12 m');
    expect(textoPrecisionEnPalabras(12.4)).toBe('Estás en algún punto dentro de 12 m');
  });

  it('nunca dice 0 m', () => {
    expect(textoPrecisionEnPalabras(0.2)).toBe('Estás en algún punto dentro de 1 m');
  });
});

describe('textoHaceTiempo', () => {
  it('en segundos y luego en minutos', () => {
    expect(textoHaceTiempo(1000, 1000)).toBe('hace 0 s');
    expect(textoHaceTiempo(1000, 4000)).toBe('hace 3 s');
    expect(textoHaceTiempo(1000, 121_000)).toBe('hace 2 min');
  });

  it('una hora en el futuro (reloj atrasado) no da un número negativo', () => {
    expect(textoHaceTiempo(5000, 1000)).toBe('hace 0 s');
  });
});

describe('altitud, velocidad y rumbo', () => {
  it('altitud en metros', () => {
    expect(textoAltitud(51.6)).toBe('52 m');
  });

  it('la velocidad pasa de m/s a km/h', () => {
    expect(textoVelocidad(0)).toBe('0 km/h');
    expect(textoVelocidad(10)).toBe('36 km/h');
  });

  it('el rumbo lleva el punto cardinal', () => {
    expect(textoRumbo(0)).toBe('0° N');
    expect(textoRumbo(45)).toBe('45° NE');
    expect(textoRumbo(180)).toBe('180° S');
    expect(textoRumbo(350)).toBe('350° N');
    expect(textoRumbo(-90)).toBe('270° O');
  });
});

describe('textoEstadoUbicacion', () => {
  it('buscando, en vivo y con precisión baja', () => {
    expect(textoEstadoUbicacion('buscando', false, null, 0)).toBe('Buscando…');
    expect(textoEstadoUbicacion('en-vivo', false, 1000, 4000)).toBe('En vivo · hace 3 s');
    expect(textoEstadoUbicacion('en-vivo', true, 1000, 4000)).toBe('Precisión baja');
  });

  it('sin posición no hay nada que decir', () => {
    expect(textoEstadoUbicacion('inactivo', false, null, 0)).toBe('');
  });
});
