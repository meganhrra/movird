import { Pipe, PipeTransform, inject } from '@angular/core';
import { textoDistanciaA } from '../data/formato-parqueo';
import { Parqueo } from '../data/parqueos';
import { UbicacionService } from '../services/ubicacion.service';

// "320 m" o "1.2 km" desde donde está la persona; null si todavía no se sabe dónde está.
// Es impura a propósito: lee la signal de la ubicación, y una pipe pura solo vuelve a correr
// cuando cambia el parqueo, no cuando llega una posición nueva
@Pipe({ name: 'distancia', pure: false })
export class DistanciaPipe implements PipeTransform {
  private ubicacion = inject(UbicacionService);

  transform(parqueo: Parqueo): string | null {
    return textoDistanciaA(parqueo, this.ubicacion.posicion()?.coordenadas);
  }
}
