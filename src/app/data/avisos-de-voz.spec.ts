import type { Ruta } from '../services/ruta.service';
import { rutaDePrueba } from '../testing/ruta-falsa';
import { AvisosDeVoz, fraseDeVoz, metrosEnVoz } from './avisos-de-voz';
import type { Avance } from './navegacion';

// Solo importan la maniobra y cuánto falta para llegar a ella
const avanceA = (ruta: Ruta, indice: number, hastaElPaso: number) =>
  ({ paso: ruta.pasos[indice], indice, hastaElPaso }) as Avance;

describe('metrosEnVoz', () => {
  it.each([
    [37, '40 metros'],
    [80, '80 metros'],
    [237, '250 metros'],
    [999, '1 kilómetro'],
    [1460, '1,5 kilómetros'],
  ])('%d m se dicen «%s»', (metros, texto) => {
    expect(metrosEnVoz(metros)).toBe(texto);
  });
});

describe('fraseDeVoz', () => {
  const ruta = rutaDePrueba();

  it('de lejos dice cuánto falta, y la calle con su nombre completo', () => {
    expect(fraseDeVoz(avanceA(ruta, 2, 200), 'Parqueo Centro')).toBe(
      'En 200 metros, gira a la izquierda hacia Avenida Juan Pablo Duarte',
    );
  });

  it('de cerca solo dice qué hacer', () => {
    expect(fraseDeVoz(avanceA(ruta, 3, 40), 'Parqueo Centro')).toBe(
      'Al final, gira a la izquierda hacia Calle del Sol',
    );
  });

  it('en la llegada nombra el parqueo, no la calle', () => {
    expect(fraseDeVoz(avanceA(ruta, 4, 300), 'Parqueo Centro')).toBe(
      'En 300 metros, llegas a Parqueo Centro',
    );
  });

  it('la salida de la rotonda va en palabras', () => {
    const rotonda = {
      ...ruta.pasos[2],
      tipo: 'roundabout',
      modificador: 'right',
      salida: 2,
      calle: 'Calle Beller',
    };

    expect(fraseDeVoz({ paso: rotonda, indice: 2, hastaElPaso: 30 } as Avance, 'Parqueo')).toBe(
      'En la rotonda, toma la segunda salida hacia Calle Beller',
    );
  });
});

describe('AvisosDeVoz', () => {
  const ruta = rutaDePrueba();

  it('avisa cada maniobra al quedar como la próxima, a 250 m y a 60 m, sin repetir', () => {
    const avisos = new AvisosDeVoz();
    const dichos = [
      [2, 420],
      [2, 400],
      [2, 240],
      [2, 200],
      [2, 55],
      [2, 20],
      [3, 200],
    ].map(([indice, metros]) => avisos.siguiente(ruta, avanceA(ruta, indice, metros), 'Parqueo'));

    expect(dichos).toEqual([
      'En 400 metros, gira a la izquierda hacia Avenida Juan Pablo Duarte',
      null,
      'En 250 metros, gira a la izquierda hacia Avenida Juan Pablo Duarte',
      null,
      'Gira a la izquierda hacia Avenida Juan Pablo Duarte',
      null,
      'En 200 metros, al final, gira a la izquierda hacia Calle del Sol',
    ]);
  });

  it('si la maniobra ya está cerca, avisa una sola vez', () => {
    const avisos = new AvisosDeVoz();

    expect(avisos.siguiente(ruta, avanceA(ruta, 3, 50), 'Parqueo')).toBe(
      'Al final, gira a la izquierda hacia Calle del Sol',
    );
    expect(avisos.siguiente(ruta, avanceA(ruta, 3, 20), 'Parqueo')).toBeNull();
  });

  it('con una ruta nueva vuelve a avisar', () => {
    const avisos = new AvisosDeVoz();
    avisos.siguiente(ruta, avanceA(ruta, 2, 200), 'Parqueo');
    const otra = rutaDePrueba();

    expect(avisos.siguiente(otra, avanceA(otra, 2, 190), 'Parqueo')).toBe(
      'En 200 metros, gira a la izquierda hacia Avenida Juan Pablo Duarte',
    );
  });
});
