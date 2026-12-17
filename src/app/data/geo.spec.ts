import { dentroDelRadio, distanciaMetros } from './geo';
import { Coordenadas } from './parqueos';

// Metros que mide un grado de latitud con el radio medio de la Tierra
const METROS_POR_GRADO = 111_194.93;

function alNorte(punto: Coordenadas, metros: number): Coordenadas {
  return { lat: punto.lat + metros / METROS_POR_GRADO, lng: punto.lng };
}

const centro: Coordenadas = { lat: 19.45003, lng: -70.69638 };
const monumento: Coordenadas = { lat: 19.45201, lng: -70.6937 };

describe('distanciaMetros', () => {
  it('es 0 en el mismo punto', () => {
    expect(distanciaMetros(centro, centro)).toBe(0);
  });

  it('un grado de latitud mide unos 111 km', () => {
    expect(distanciaMetros({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeCloseTo(
      METROS_POR_GRADO,
      0,
    );
  });

  it('un grado de longitud mide menos lejos del ecuador', () => {
    // A la altura de Santiago, 0.01° de longitud son unos 1048 m, no los 1112 del ecuador
    const distancia = distanciaMetros({ lat: 19.45, lng: -70.69 }, { lat: 19.45, lng: -70.68 });
    expect(distancia).toBeCloseTo(1048.49, 1);
  });

  it('da la misma distancia en los dos sentidos', () => {
    expect(distanciaMetros(centro, monumento)).toBeCloseTo(356.97, 1);
    expect(distanciaMetros(monumento, centro)).toBeCloseTo(356.97, 1);
  });
});

describe('dentroDelRadio', () => {
  it('está dentro a 49 m de un radio de 50 m', () => {
    expect(dentroDelRadio(alNorte(centro, 49), centro, 50)).toBe(true);
  });

  it('está fuera a 51 m de un radio de 50 m', () => {
    expect(dentroDelRadio(alNorte(centro, 51), centro, 50)).toBe(false);
  });

  it('justo en el borde cuenta como dentro', () => {
    expect(dentroDelRadio(monumento, centro, distanciaMetros(centro, monumento))).toBe(true);
  });
});
