import { Pipe, PipeTransform } from '@angular/core';
import { textoPrecio } from '../data/formato-parqueo';
import { Parqueo } from '../data/parqueos';

@Pipe({ name: 'precio' })
export class PrecioPipe implements PipeTransform {
  transform(parqueo: Parqueo): string {
    return textoPrecio(parqueo);
  }
}
