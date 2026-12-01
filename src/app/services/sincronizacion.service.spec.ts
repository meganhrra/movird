import { TestBed } from '@angular/core/testing';
import { AlmacenamientoFalso, proveerAlmacenamientoFalso } from '../testing/almacenamiento-falso';
import { AlmacenamientoService } from './almacenamiento.service';
import { SincronizacionService } from './sincronizacion.service';

describe('SincronizacionService', () => {
  let almacenamiento: AlmacenamientoFalso;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [proveerAlmacenamientoFalso()] });
    almacenamiento = TestBed.inject(AlmacenamientoService) as unknown as AlmacenamientoFalso;
  });

  it('guarda cada cambio pendiente en el almacenamiento', async () => {
    const servicio = TestBed.inject(SincronizacionService);

    await servicio.agregar(4, true);
    await servicio.agregar(1, false);

    expect(servicio.pendientes()).toEqual({ 4: true, 1: false });
    expect(almacenamiento.datos.get('pendientes')).toEqual({ 4: true, 1: false });
  });

  it('si el mismo parqueo cambia varias veces, queda solo el último valor', async () => {
    const servicio = TestBed.inject(SincronizacionService);

    await servicio.agregar(2, false);
    await servicio.agregar(2, true);
    await servicio.agregar(2, false);

    expect(servicio.pendientes()).toEqual({ 2: false });
  });

  it('recupera los pendientes al abrir la app', async () => {
    almacenamiento.datos.set('pendientes', { 5: true });
    const servicio = TestBed.inject(SincronizacionService);
    await servicio.cargado;

    expect(servicio.pendientes()).toEqual({ 5: true });
  });
});
