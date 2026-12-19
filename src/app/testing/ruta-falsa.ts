import { Provider } from '@angular/core';
import type { Coordenadas } from '../data/parqueos';
import { Ruta, RutaService } from '../services/ruta.service';

// Ruta real del servidor de FOSSGIS (18 dic 2026), de cerca del Monumento a Parqueo Centro.
// La línea lleva solo los puntos de cada giro
export function rutaDePrueba(): Ruta {
  const paso = (
    tipo: string,
    modificador: string | null,
    calle: string,
    [lng, lat]: [number, number],
    distancia: number,
    duracion: number,
  ) => ({ tipo, modificador, salida: null, calle, punto: { lat, lng }, distancia, duracion });
  const pasos = [
    paso('depart', 'right', 'Avenida República de Argentina', [-70.692903, 19.452765], 55, 5.4),
    paso('turn', 'slight right', 'Avenida Las Carreras', [-70.693364, 19.452557], 455, 56.7),
    paso('turn', 'left', 'Avenida Juan Pablo Duarte', [-70.697613, 19.453345], 349, 30.7),
    paso('end of road', 'left', 'Calle del Sol', [-70.698372, 19.450273], 211, 13.8),
    paso('arrive', null, 'Calle del Sol', [-70.69638, 19.450032], 0, 0),
  ];
  return { linea: pasos.map((p) => p.punto), distancia: 1069.4, duracion: 106.6, pasos };
}

// Reemplaza a RutaService en las pruebas de pantallas. respuesta es lo que devuelve la próxima
// vez; con null, la app tiene que seguir con la línea recta
export class RutaFalsa implements Pick<RutaService, 'calcular'> {
  respuesta: Ruta | null = rutaDePrueba();
  readonly pedidas: { desde: Coordenadas; hasta: Coordenadas }[] = [];

  async calcular(desde: Coordenadas, hasta: Coordenadas): Promise<Ruta | null> {
    this.pedidas.push({ desde, hasta });
    return this.respuesta;
  }
}

export function proveerRutaFalsa(ruta = new RutaFalsa()): Provider {
  return { provide: RutaService, useValue: ruta };
}
