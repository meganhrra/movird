import { marcadorEnImagen, rutaDemo } from './mapa-imagen';
import { PARQUEOS } from './parqueos';

describe('rutas de ejemplo', () => {
  const conRuta = PARQUEOS.filter((p) => rutaDemo(p));

  it('hay ruta para cada parqueo que tiene marcador en la imagen', () => {
    expect(conRuta.map((p) => p.id)).toEqual(
      PARQUEOS.filter((p) => marcadorEnImagen(p)).map((p) => p.id),
    );
  });

  it('todas salen del mismo lugar y terminan en la punta del marcador', () => {
    const salida = rutaDemo(conRuta[0])![0];
    for (const parqueo of conRuta) {
      const ruta = rutaDemo(parqueo)!;
      expect(ruta[0]).toEqual(salida);
      expect(ruta.at(-1)!.x).toBeCloseTo(marcadorEnImagen(parqueo)!.x, 3);
      expect(ruta.at(-1)!.y).toBeCloseTo(marcadorEnImagen(parqueo)!.y, 3);
    }
  });

  it('ningún punto queda fuera de la imagen', () => {
    for (const parqueo of conRuta) {
      for (const { x, y } of rutaDemo(parqueo)!) {
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(1);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(1);
      }
    }
  });
});
