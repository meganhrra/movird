import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { EstadoRedComponent } from '../components/estado-red/estado-red.component';

@NgModule({
  declarations: [EstadoRedComponent],
  imports: [CommonModule],
  exports: [EstadoRedComponent],
})
export class SharedModule {}
