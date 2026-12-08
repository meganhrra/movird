import { Pipe, PipeTransform } from '@angular/core';
import { textoDistancia } from '../data/formato-parqueo';
import { Parqueo } from '../data/parqueos';

@Pipe({ name: 'distancia' })
export class DistanciaPipe implements PipeTransform {
  transform(parqueo: Parqueo): string {
    return textoDistancia(parqueo);
  }
}
