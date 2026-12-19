import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';
import { parqueoExiste } from './shared/parqueo-existe.guard';

const routes: Routes = [
  {
    path: '',
    redirectTo: 'inicio',
    pathMatch: 'full',
  },
  {
    path: 'inicio',
    loadChildren: () => import('./pages/inicio/inicio.module').then((m) => m.InicioPageModule),
  },
  {
    path: 'mapa',
    loadChildren: () => import('./pages/mapa/mapa.module').then((m) => m.MapaPageModule),
  },
  {
    path: 'favoritos',
    loadChildren: () =>
      import('./pages/favoritos/favoritos.module').then((m) => m.FavoritosPageModule),
  },
  {
    path: 'resultados',
    loadChildren: () =>
      import('./pages/resultados/resultados.module').then((m) => m.ResultadosPageModule),
  },
  {
    path: 'parqueo/:id/siguiendo',
    canActivate: [parqueoExiste],
    loadChildren: () =>
      import('./pages/siguiendo/siguiendo.module').then((m) => m.SiguiendoPageModule),
  },
  {
    path: 'parqueo/:id/como-llegar',
    canActivate: [parqueoExiste],
    loadChildren: () =>
      import('./pages/como-llegar/como-llegar.module').then((m) => m.ComoLlegarPageModule),
  },
  {
    path: 'parqueo/:id',
    canActivate: [parqueoExiste],
    loadChildren: () =>
      import('./pages/detalles/detalles.module').then((m) => m.DetallesPageModule),
  },
  {
    path: 'tu-ubicacion',
    loadChildren: () =>
      import('./pages/tu-ubicacion/tu-ubicacion.module').then((m) => m.TuUbicacionPageModule),
  },
  {
    path: 'compartir',
    loadChildren: () =>
      import('./pages/compartir/compartir.module').then((m) => m.CompartirPageModule),
  },
  {
    path: '**',
    redirectTo: 'inicio',
  },
];

@NgModule({
  imports: [
    RouterModule.forRoot(routes, {
      preloadingStrategy: PreloadAllModules,
      bindToComponentInputs: true,
    }),
  ],
  exports: [RouterModule],
})
export class AppRoutingModule {}
