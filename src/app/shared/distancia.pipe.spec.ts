import { TestBed } from '@angular/core/testing';
import { PARQUEOS } from '../data/parqueos';
import { UbicacionService } from '../services/ubicacion.service';
import {
  UbicacionFalsa,
  posicionDePrueba,
  proveerUbicacionFalsa,
} from '../testing/ubicacion-falsa';
import { DistanciaPipe } from './distancia.pipe';

describe('DistanciaPipe', () => {
  let pipe: DistanciaPipe;
  let ubicacion: UbicacionFalsa;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [proveerUbicacionFalsa(), DistanciaPipe] });
    pipe = TestBed.inject(DistanciaPipe);
    ubicacion = TestBed.inject(UbicacionService) as unknown as UbicacionFalsa;
  });

  it('sin ubicación devuelve null: no inventa una distancia', () => {
    expect(pipe.transform(PARQUEOS[0])).toBeNull();
  });

  it('con ubicación calcula la distancia en línea recta', () => {
    ubicacion.posicion.set(posicionDePrueba({ lat: 19.4505, lng: -70.6965 }));

    expect(pipe.transform(PARQUEOS[0])).toBe('50 m');
    expect(pipe.transform(PARQUEOS[4])).toBe('990 m');
  });

  it('cambia cuando llega otra posición, sin que cambie el parqueo', () => {
    ubicacion.posicion.set(posicionDePrueba({ lat: 19.4505, lng: -70.6965 }));
    expect(pipe.transform(PARQUEOS[4])).toBe('990 m');

    ubicacion.posicion.set(posicionDePrueba({ lat: 19.4592, lng: -70.6944 }));
    expect(pipe.transform(PARQUEOS[4])).toBe('10 m');
  });
});
