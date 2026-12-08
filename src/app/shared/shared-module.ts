import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { EstadoRedComponent } from '../components/estado-red/estado-red.component';
import { DistanciaPipe } from './distancia.pipe';
import { PrecioPipe } from './precio.pipe';

@NgModule({
  declarations: [EstadoRedComponent],
  imports: [CommonModule, DistanciaPipe, PrecioPipe],
  exports: [EstadoRedComponent, DistanciaPipe, PrecioPipe],
})
export class SharedModule {}
