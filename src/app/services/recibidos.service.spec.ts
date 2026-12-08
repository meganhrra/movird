import { TestBed } from '@angular/core/testing';

import { PARQUEOS } from '../data/parqueos';
import { AlmacenamientoFalso, proveerAlmacenamientoFalso } from '../testing/almacenamiento-falso';
import { AlmacenamientoService } from './almacenamiento.service';
import { MAXIMO_RECIBIDOS, RecibidosService, haceCuanto } from './recibidos.service';

describe('RecibidosService', () => {
  let almacenamiento: AlmacenamientoFalso;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [proveerAlmacenamientoFalso()] });
    almacenamiento = TestBed.inject(AlmacenamientoService) as unknown as AlmacenamientoFalso;
  });

  it('guarda el parqueo recibido al principio de la lista', async () => {
    const servicio = TestBed.inject(RecibidosService);

    await servicio.agregar(PARQUEOS[0], 1000);
    await servicio.agregar(PARQUEOS[1], 2000);

    expect(servicio.lista().map((r) => r.parqueo.id)).toEqual([2, 1]);
    expect(almacenamiento.datos.get('recibidos')).toEqual([
      { id: 2, fecha: 2000 },
      { id: 1, fecha: 1000 },
    ]);
  });

  it('si llega uno repetido, sube al principio sin duplicarse', async () => {
    const servicio = TestBed.inject(RecibidosService);
    await servicio.agregar(PARQUEOS[0], 1000);
    await servicio.agregar(PARQUEOS[1], 2000);

    await servicio.agregar(PARQUEOS[0], 3000);

    expect(servicio.lista()).toEqual([
      { parqueo: PARQUEOS[0], fecha: 3000 },
      { parqueo: PARQUEOS[1], fecha: 2000 },
    ]);
  });

  it('agregar uno con su fecha de antes lo devuelve a su lugar (para Deshacer)', async () => {
    const servicio = TestBed.inject(RecibidosService);
    await servicio.agregar(PARQUEOS[0], 1000);
    await servicio.agregar(PARQUEOS[1], 2000);
    await servicio.agregar(PARQUEOS[2], 3000);
    await servicio.quitar(PARQUEOS[1].id);

    await servicio.agregar(PARQUEOS[1], 2000);

    expect(servicio.lista().map((r) => r.parqueo.id)).toEqual([3, 2, 1]);
  });

  it(`guarda como máximo ${MAXIMO_RECIBIDOS}`, async () => {
    almacenamiento.datos.set(
      'recibidos',
      Array.from({ length: MAXIMO_RECIBIDOS }, (_, i) => ({ id: (i % 5) + 1, fecha: i })),
    );
    const servicio = TestBed.inject(RecibidosService);

    await servicio.agregar(PARQUEOS[4], 999);

    expect(servicio.lista().length).toBeLessThanOrEqual(MAXIMO_RECIBIDOS);
    expect(servicio.lista()[0].parqueo).toEqual(PARQUEOS[4]);
  });

  it('al abrir la app carga lo guardado e ignora lo que no es válido', async () => {
    almacenamiento.datos.set('recibidos', [
      { id: 3, fecha: 500 },
      { id: 99, fecha: 400 },
      { id: '2', fecha: 300 },
      'basura',
    ]);
    const servicio = TestBed.inject(RecibidosService);
    await servicio.cargado;

    expect(servicio.lista()).toEqual([{ parqueo: PARQUEOS[2], fecha: 500 }]);
  });

  it('quita uno o borra todo', async () => {
    const servicio = TestBed.inject(RecibidosService);
    await servicio.agregar(PARQUEOS[0]);
    await servicio.agregar(PARQUEOS[1]);

    await servicio.quitar(PARQUEOS[1].id);
    expect(servicio.lista().map((r) => r.parqueo.id)).toEqual([1]);

    await servicio.borrarTodo();
    expect(servicio.lista()).toEqual([]);
    expect(almacenamiento.datos.get('recibidos')).toEqual([]);
  });

  it('dice hace cuánto llegó', () => {
    const ahora = new Date(2026, 11, 7, 19, 30).getTime();
    const minuto = 60_000;

    expect(haceCuanto(ahora, ahora)).toBe('hace un momento');
    expect(haceCuanto(ahora - 5 * minuto, ahora)).toBe('hace 5 minutos');
    expect(haceCuanto(ahora - 3 * 60 * minuto, ahora)).toBe('hace 3 horas');
    expect(haceCuanto(ahora - 24 * 60 * minuto, ahora)).toBe('ayer');
  });

  it('si la hora del teléfono cambió, una fecha futura cuenta como reciente', () => {
    const ahora = Date.now();

    expect(haceCuanto(ahora + 5 * 60_000, ahora)).toBe('hace un momento');
  });
});
