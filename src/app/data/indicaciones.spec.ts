import type { Paso } from '../services/ruta.service';
import { Flecha, ICONOS_DE_GIRO, iconoDeFlecha, indicacion, nombreCorto } from './indicaciones';

const paso = (
  tipo: string,
  modificador: string | null = null,
  salida: number | null = null,
): Paso => ({
  tipo,
  modificador,
  salida,
  calle: 'Avenida Juan Pablo Duarte',
  punto: { lat: 19.4533, lng: -70.6976 },
  distancia: 349,
  duracion: 30.7,
});

describe('indicacion', () => {
  it.each([
    ['left', 'izquierda', 'Gira a la izquierda'],
    ['sharp left', 'izquierda', 'Gira a la izquierda'],
    ['slight left', 'ligera-izquierda', 'Gira un poco a la izquierda'],
    ['right', 'derecha', 'Gira a la derecha'],
    ['sharp right', 'derecha', 'Gira a la derecha'],
    ['slight right', 'ligera-derecha', 'Gira un poco a la derecha'],
    ['uturn', 'vuelta-en-u', 'Da la vuelta en U'],
    ['straight', 'recto', 'Sigue derecho'],
  ])('un giro %s es la flecha %s: «%s»', (modificador, flecha, accion) => {
    expect(indicacion(paso('turn', modificador))).toEqual({ flecha, accion });
  });

  it('un giro sin modificador es seguir derecho', () => {
    expect(indicacion(paso('turn'))).toEqual({ flecha: 'recto', accion: 'Sigue derecho' });
  });

  it('al final de la calle lo dice primero', () => {
    expect(indicacion(paso('end of road', 'left'))).toEqual({
      flecha: 'izquierda',
      accion: 'Al final, gira a la izquierda',
    });
  });

  it('en la rotonda dice qué salida tomar', () => {
    expect(indicacion(paso('roundabout', 'right', 2))).toEqual({
      flecha: 'rotonda',
      accion: 'En la rotonda, toma la 2.ª salida',
    });
    expect(indicacion(paso('rotary', 'right'))).toEqual({
      flecha: 'rotonda',
      accion: 'Entra en la rotonda',
    });
  });

  it('en una bifurcación dice de qué lado mantenerse', () => {
    expect(indicacion(paso('fork', 'slight right')).accion).toBe(
      'En la bifurcación, mantente a la derecha',
    );
  });

  it('cuando solo cambia el nombre de la calle, se sigue derecho', () => {
    expect(indicacion(paso('new name', 'straight'))).toEqual({
      flecha: 'recto',
      accion: 'Sigue derecho',
    });
  });

  it('al salir y al llegar', () => {
    expect(indicacion(paso('depart', 'right'))).toEqual({ flecha: 'recto', accion: 'Sal por' });
    expect(indicacion(paso('arrive'), 'Parqueo Centro')).toEqual({
      flecha: 'llegada',
      accion: 'Llegas a Parqueo Centro',
    });
  });

  it('un tipo que no conoce se trata como un giro, como pide OSRM', () => {
    expect(indicacion(paso('use lane', 'left'))).toEqual({
      flecha: 'izquierda',
      accion: 'Gira a la izquierda',
    });
  });
});

describe('iconos de las flechas', () => {
  const flechas: Flecha[] = [
    'recto',
    'izquierda',
    'derecha',
    'ligera-izquierda',
    'ligera-derecha',
    'vuelta-en-u',
    'rotonda',
  ];

  it('cada flecha tiene su ícono; la llegada usa el pin', () => {
    for (const flecha of flechas) {
      expect(ICONOS_DE_GIRO[iconoDeFlecha(flecha)]).toBeDefined();
    }
    expect(iconoDeFlecha('llegada')).toBe('location-sharp');
  });

  it('son SVG que Ionicons acepta: solo trazos, sin relleno y con el color del texto', () => {
    for (const icono of Object.values(ICONOS_DE_GIRO)) {
      expect(icono.startsWith('data:image/svg+xml;utf8,')).toBe(true);
      const svg = new DOMParser().parseFromString(
        icono.split(',').slice(1).join(','),
        'image/svg+xml',
      ).documentElement;
      expect(svg.getAttribute('class')).toBe('ionicon');
      for (const forma of Array.from(svg.children)) {
        expect(['path', 'circle']).toContain(forma.nodeName);
        expect(forma.getAttribute('class')).toBe('ionicon-fill-none');
        expect(forma.hasAttribute('stroke')).toBe(false);
      }
    }
  });
});

describe('nombreCorto', () => {
  it('abrevia las avenidas y deja lo demás igual', () => {
    expect(nombreCorto('Avenida Juan Pablo Duarte')).toBe('Av. Juan Pablo Duarte');
    expect(nombreCorto('Calle del Sol')).toBe('Calle del Sol');
    expect(nombreCorto('Calle Avenida Vieja')).toBe('Calle Avenida Vieja');
  });
});
