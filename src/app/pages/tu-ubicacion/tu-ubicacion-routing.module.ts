import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { TuUbicacionPage } from './tu-ubicacion.page';

const routes: Routes = [
  {
    path: '',
    component: TuUbicacionPage,
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class TuUbicacionPageRoutingModule {}
