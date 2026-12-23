import {
  Filtros,
  Parqueo,
  PARQUEOS,
  SIN_FILTROS,
  coincideBusqueda,
  combinarFiltros,
  cumpleFiltros,
  hayFiltros,
  estaAbierto,
  ordenarPorDistancia,
} from './parqueos';

const centro = PARQUEOS[0]; // abierto 24 h
const lasCarreras = PARQUEOS[3]; // 7:00 a. m. – 5:00 p. m.

describe('coincideBusqueda', () => {
  it('ignora tildes y mayúsculas', () => {
    expect(coincideBusqueda(centro, 'PUBLICO')).toBe(true);
    expect(coincideBusqueda(centro, 'centro')).toBe(true);
  });

  it('sin texto acepta cualquier parqueo', () => {
    expect(coincideBusqueda(centro, '   ')).toBe(true);
  });

  it('busca por calle, sector y combinaciones de nombre y dirección', () => {
    expect(coincideBusqueda(centro, 'parqueo   los pepines')).toBe(true);
    expect(coincideBusqueda(PARQUEOS[4], 'avenida 27 de febrero')).toBe(true);
    expect(coincideBusqueda(centro, 'PARQUEOS PUBLICOS')).toBe(true);
    expect(coincideBusqueda(centro, 'privado los pepines')).toBe(false);
  });

  it('rechaza lo que no coincide', () => {
    expect(coincideBusqueda(centro, 'jardines')).toBe(false);
  });
});

describe('estaAbierto', () => {
  it('respeta la hora de cierre', () => {
    expect(estaAbierto(lasCarreras, new Date(2026, 10, 26, 16, 59))).toBe(true);
    expect(estaAbierto(lasCarreras, new Date(2026, 10, 26, 17, 0))).toBe(false);
    expect(estaAbierto(lasCarreras, new Date(2026, 10, 26, 6, 30))).toBe(false);
  });

  it('un parqueo de 24 h siempre está abierto', () => {
    expect(estaAbierto(centro, new Date(2026, 10, 26, 3, 0))).toBe(true);
  });
});

describe('ordenarPorDistancia', () => {
  // Pegado a Los Jardines (id 5), que es el más lejano del Centro
  const enLosJardines = { lat: 19.4592, lng: -70.6944 };

  it('ordena del más cercano al más lejano sin cambiar la lista original', () => {
    const desordenados: Parqueo[] = [PARQUEOS[0], PARQUEOS[4], PARQUEOS[2]];
    const ordenados = ordenarPorDistancia(desordenados, enLosJardines);

    expect(ordenados.map((p) => p.id)).toEqual([5, 3, 1]);
    expect(desordenados.map((p) => p.id)).toEqual([1, 5, 3]);
  });

  it('depende de dónde está la persona, no de un dato fijo', () => {
    const cercaDelCentro = { lat: 19.4505, lng: -70.6965 };

    const desdeCentro = ordenarPorDistancia(PARQUEOS, cercaDelCentro);
    const desdeJardines = ordenarPorDistancia(PARQUEOS, enLosJardines);

    expect(desdeCentro[0].id).toBe(1);
    expect(desdeJardines[0].id).toBe(5);
    expect(desdeCentro[0].id).not.toBe(desdeJardines[0].id);
    expect(desdeCentro).toHaveLength(20);
    expect(desdeJardines).toHaveLength(20);
  });

  it('sin ubicación deja la lista como está', () => {
    const desordenados: Parqueo[] = [PARQUEOS[4], PARQUEOS[0], PARQUEOS[2]];

    expect(ordenarPorDistancia(desordenados, null).map((p) => p.id)).toEqual([5, 1, 3]);
    expect(ordenarPorDistancia(desordenados).map((p) => p.id)).toEqual([5, 1, 3]);
  });
});

describe('cumpleFiltros', () => {
  const tarde = new Date(2026, 10, 26, 18, 0);

  it('sin filtros acepta todos los parqueos', () => {
    expect(PARQUEOS.every((p) => cumpleFiltros(p, SIN_FILTROS, tarde))).toBe(true);
  });

  it('combina tipo, horario y disponibilidad', () => {
    const filtros: Filtros = { tipo: 'Público', soloAbiertos: true, soloConfirmados: true };
    const ids = PARQUEOS.filter((p) => cumpleFiltros(p, filtros, tarde)).map((p) => p.id);

    expect(ids).toEqual([1, 3, 6, 8, 11]);
  });
});

// Los datos de demostración alimentan los enlaces de Google Maps, Waze y el teléfono:
// un error aquí manda al usuario a otro lugar o a otro número
describe('PARQUEOS', () => {
  it('cada parqueo tiene un id distinto', () => {
    const ids = PARQUEOS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('las coordenadas caen dentro de Santiago de los Caballeros', () => {
    for (const { coordenadas } of PARQUEOS) {
      expect(coordenadas.lat).toBeGreaterThan(19.4);
      expect(coordenadas.lat).toBeLessThan(19.52);
      expect(coordenadas.lng).toBeGreaterThan(-70.76);
      expect(coordenadas.lng).toBeLessThan(-70.64);
    }
  });

  it('los teléfonos son de ejemplo (555-01xx) y de un código de área dominicano', () => {
    for (const { telefono } of PARQUEOS) {
      expect(telefono).toMatch(/^(809|829|849)-(555-01\d\d|581-7000)$/);
    }
  });

  it('el horario y los espacios tienen sentido', () => {
    for (const p of PARQUEOS) {
      expect(p.abre).toBeGreaterThanOrEqual(0);
      expect(p.cierra).toBeLessThanOrEqual(24);
      expect(p.abre).toBeLessThan(p.cierra);
      if (p.disponibilidad.estado === 'confirmada') {
        expect(p.disponibilidad.libres).toBeLessThanOrEqual(p.capacidad);
      }
    }
  });
});

describe('combinarFiltros', () => {
  const publicos: Filtros = { ...SIN_FILTROS, tipo: 'Público' };

  it('lo que fija el atajo no se puede quitar desde la hoja', () => {
    const elegidos: Filtros = { tipo: 'Privado', soloAbiertos: true, soloConfirmados: true };

    expect(combinarFiltros(publicos, elegidos)).toEqual({
      tipo: 'Público',
      soloAbiertos: true,
      soloConfirmados: true,
    });
  });

  it('sin atajo, manda lo que se eligió en la hoja', () => {
    const elegidos: Filtros = { ...SIN_FILTROS, tipo: 'Privado' };

    expect(combinarFiltros(SIN_FILTROS, elegidos)).toEqual(elegidos);
  });
});

describe('hayFiltros', () => {
  it('solo es verdad si se eligió algo', () => {
    expect(hayFiltros(SIN_FILTROS)).toBe(false);
    expect(hayFiltros({ ...SIN_FILTROS, soloConfirmados: true })).toBe(true);
  });
});
