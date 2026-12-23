import {
  estadoHorario,
  textoDistanciaA,
  textoDistanciaMetros,
  textoHace,
  textoHora,
  textoHorarioSemana,
  textoMetros,
  textoMinutos,
  textoPrecio,
} from './formato-parqueo';
import { PARQUEOS } from './parqueos';

const centro = PARQUEOS[0]; // las 24 horas
const calleDelSol = PARQUEOS[1]; // 7:00 a. m. – 10:00 p. m.
const supermercadoNacional = PARQUEOS[16];
const domingo = (hora: number, minuto = 0) => new Date(2026, 11, 13, hora, minuto);

const a = (hora: number, minuto = 0) => new Date(2026, 11, 8, hora, minuto);

describe('textoHora', () => {
  it('usa el formato de 12 horas', () => {
    expect(textoHora(7)).toBe('7:00 a. m.');
    expect(textoHora(12)).toBe('12:00 p. m.');
    expect(textoHora(17)).toBe('5:00 p. m.');
    expect(textoHora(0)).toBe('12:00 a. m.');
    expect(textoHora(24)).toBe('12:00 a. m.');
  });

  it('con minutos, como la hora de llegada', () => {
    expect(textoHora(9, 42)).toBe('9:42 a. m.');
    expect(textoHora(13, 5)).toBe('1:05 p. m.');
  });
});

describe('estadoHorario', () => {
  it('un parqueo de 24 horas siempre está abierto', () => {
    expect(estadoHorario(centro, a(3))).toEqual({ abierto: true, detalle: 'las 24 horas' });
  });
  it('respeta el horario especial del domingo', () => {
    expect(estadoHorario(supermercadoNacional, domingo(7))).toEqual({
      abierto: false,
      detalle: 'hasta las 8:00 a. m.',
    });

    expect(estadoHorario(supermercadoNacional, domingo(8))).toEqual({
      abierto: true,
      detalle: 'hasta las 9:00 p. m.',
    });

    expect(estadoHorario(supermercadoNacional, domingo(21))).toEqual({
      abierto: false,
      detalle: 'hasta las 8:00 a. m.',
    });
  });
  it('abierto dice hasta qué hora', () => {
    expect(estadoHorario(calleDelSol, a(21, 59))).toEqual({
      abierto: true,
      detalle: 'hasta las 10:00 p. m.',
    });
  });

  it('cerrado dice cuándo vuelve a abrir, antes y después del horario', () => {
    const cerrado = { abierto: false, detalle: 'hasta las 7:00 a. m.' };
    expect(estadoHorario(calleDelSol, a(22))).toEqual(cerrado);
    expect(estadoHorario(calleDelSol, a(6, 59))).toEqual(cerrado);
  });
});

describe('textoHorarioSemana', () => {
  it('muestra el horario completo', () => {
    expect(textoHorarioSemana(centro)).toBe('Todos los días, 24 horas');
    expect(textoHorarioSemana(calleDelSol)).toBe('Todos los días, de 7:00 a. m. a 10:00 p. m.');
  });
});
it('muestra el horario especial del domingo', () => {
  expect(textoHorarioSemana(supermercadoNacional)).toBe(
    'Lunes a sábado, de 7:00 a. m. a 10:00 p. m.; domingo, de 8:00 a. m. a 9:00 p. m.',
  );
});

describe('textoDistanciaMetros', () => {
  it('cerca de ti, en metros redondeados a 10', () => {
    expect(textoDistanciaMetros(53.8)).toBe('50 m');
    expect(textoDistanciaMetros(338)).toBe('340 m');
    expect(textoDistanciaMetros(3)).toBe('10 m');
  });

  it('desde 1 km, en kilómetros con un decimal', () => {
    expect(textoDistanciaMetros(1040)).toBe('1.0 km');
    expect(textoDistanciaMetros(2460)).toBe('2.5 km');
  });
});

describe('textoDistanciaA', () => {
  it('calcula la distancia en línea recta desde donde está la persona', () => {
    // Las Carreras queda a unos 266 m de este punto
    expect(textoDistanciaA(PARQUEOS[3], { lat: 19.4505, lng: -70.6965 })).toBe('270 m');
  });

  it('sin ubicación no inventa una distancia', () => {
    expect(textoDistanciaA(centro, null)).toBeNull();
    expect(textoDistanciaA(centro, undefined)).toBeNull();
  });
});

describe('textos cortos', () => {
  it('precio', () => {
    expect(textoPrecio(centro)).toBe('RD$ 100');
  });

  it('distancia en metros hasta 1 km y en kilómetros desde ahí', () => {
    expect(textoMetros(8.4)).toBe('8 m');
    expect(textoMetros(171)).toBe('170 m');
    expect(textoMetros(994)).toBe('990 m');
    expect(textoMetros(996)).toBe('1.0 km');
    expect(textoMetros(1249)).toBe('1.2 km');
  });

  it('tiempo de manejo en minutos, nunca menos de 1, y desde una hora en horas', () => {
    expect(textoMinutos(20)).toBe('1 min');
    expect(textoMinutos(106.6)).toBe('2 min');
    expect(textoMinutos(3599)).toBe('1 h');
    expect(textoMinutos(3900)).toBe('1 h 5 min');
  });

  it('hace cuánto se confirmó', () => {
    expect(textoHace(0)).toBe('Ahora mismo');
    expect(textoHace(10)).toBe('Hace 10 min');
    expect(textoHace(60)).toBe('Hace 1 hora');
    expect(textoHace(135)).toBe('Hace 2 horas');
  });
});
