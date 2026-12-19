import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { environment } from '../../environments/environment';
import type { Coordenadas } from '../data/parqueos';

// Un paso de la ruta: la maniobra al empezarlo y lo que mide hasta el siguiente
// (https://project-osrm.org/docs/v5.24.0/api/#routestep-object)
export interface Paso {
  tipo: string; // turn, end of road, roundabout, arrive...
  modificador: string | null; // left, slight right, uturn...
  salida: number | null; // en las rotondas, qué salida tomar
  calle: string;
  punto: Coordenadas;
  distancia: number; // en metros
  duracion: number; // en segundos
}

export interface Ruta {
  linea: Coordenadas[];
  distancia: number;
  duracion: number;
  pasos: Paso[];
}

// Condiciones del servidor de FOSSGIS: como máximo una petición por segundo
export const ESPERA_ENTRE_PETICIONES_MS = 1_000;
export const TIEMPO_MAXIMO_RUTA_MS = 10_000;

interface RespuestaOsrm {
  code: string;
  routes?: {
    distance: number;
    duration: number;
    geometry: { coordinates: [number, number][] };
    legs: {
      steps: {
        name: string;
        distance: number;
        duration: number;
        maneuver: { type: string; modifier?: string; exit?: number; location: [number, number] };
      }[];
    }[];
  }[];
}

const aCoordenadas = ([lng, lat]: [number, number]): Coordenadas => ({ lat, lng });

@Injectable({
  providedIn: 'root',
})
export class RutaService {
  private http = inject(HttpClient);
  private siguientePeticion = 0;

  // Ruta en carro por calles. Si el servidor no responde o no encuentra camino, da null y la
  // app sigue con la línea recta
  async calcular(desde: Coordenadas, hasta: Coordenadas): Promise<Ruta | null> {
    const espera = this.reservarTurno();
    if (espera > 0) {
      await new Promise((listo) => setTimeout(listo, espera));
    }
    const puntos = [desde, hasta].map(({ lat, lng }) => `${lng},${lat}`).join(';');
    const url = `${environment.rutasUrl}/route/v1/driving/${puntos}`;
    try {
      const respuesta = await firstValueFrom(
        this.http
          .get<RespuestaOsrm>(url, {
            params: { overview: 'full', geometries: 'geojson', steps: 'true' },
          })
          .pipe(timeout(TIEMPO_MAXIMO_RUTA_MS)),
      );
      // Sin camino (code: NoRoute) no trae rutas
      const ruta = respuesta.routes?.[0];
      return ruta ? this.aRuta(ruta) : null;
    } catch {
      return null;
    }
  }

  // Cuánto falta para poder hacer la próxima petición; la deja apartada para esta
  private reservarTurno(): number {
    const ahora = Date.now();
    const espera = Math.max(0, this.siguientePeticion - ahora);
    this.siguientePeticion = ahora + espera + ESPERA_ENTRE_PETICIONES_MS;
    return espera;
  }

  private aRuta(ruta: NonNullable<RespuestaOsrm['routes']>[number]): Ruta {
    return {
      linea: ruta.geometry.coordinates.map(aCoordenadas),
      distancia: ruta.distance,
      duracion: ruta.duration,
      pasos: ruta.legs.flatMap((tramo) =>
        tramo.steps.map((paso) => ({
          tipo: paso.maneuver.type,
          modificador: paso.maneuver.modifier ?? null,
          salida: paso.maneuver.exit ?? null,
          calle: paso.name,
          punto: aCoordenadas(paso.maneuver.location),
          distancia: paso.distance,
          duracion: paso.duration,
        })),
      ),
    };
  }
}
