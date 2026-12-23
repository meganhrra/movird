import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { EstadoRedComponent } from '../components/estado-red/estado-red.component';
import { ConUbicacionDirective } from './con-ubicacion.directive';
import { DistanciaPipe } from './distancia.pipe';
import { PrecioPipe } from './precio.pipe';

@NgModule({
  declarations: [EstadoRedComponent],
  imports: [CommonModule, ConUbicacionDirective, DistanciaPipe, PrecioPipe],
  exports: [EstadoRedComponent, ConUbicacionDirective, DistanciaPipe, PrecioPipe],
})
export class SharedModule {}
