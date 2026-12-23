import { NgModule, inject } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';
import { parqueoExiste } from './shared/parqueo-existe.guard';
import { SesionService } from './services/sesion.service';
import { accesoMovird } from './shared/acceso-movird.guard';

const routes: Routes = [
  {
    path: '',
    redirectTo: () => (inject(SesionService).puedeEntrar() ? 'inicio' : 'bienvenida'),
    pathMatch: 'full',
  },
  {
    path: 'bienvenida',
    loadComponent: () =>
      import('./pages/acceso/bienvenida.component').then((m) => m.BienvenidaComponent),
  },
  {
    path: 'inicio',
    canActivate: [accesoMovird],
    loadChildren: () => import('./pages/inicio/inicio.module').then((m) => m.InicioPageModule),
  },
  {
    path: 'mapa',
    canActivate: [accesoMovird],
    loadChildren: () => import('./pages/mapa/mapa.module').then((m) => m.MapaPageModule),
  },
  {
    path: 'favoritos',
    canActivate: [accesoMovird],
    loadChildren: () =>
      import('./pages/favoritos/favoritos.module').then((m) => m.FavoritosPageModule),
  },
  {
    path: 'resultados',
    canActivate: [accesoMovird],
    loadChildren: () =>
      import('./pages/resultados/resultados.module').then((m) => m.ResultadosPageModule),
  },
  {
    path: 'parqueo/:id/siguiendo',
    canActivate: [accesoMovird, parqueoExiste],
    loadChildren: () =>
      import('./pages/siguiendo/siguiendo.module').then((m) => m.SiguiendoPageModule),
  },
  {
    path: 'parqueo/:id/como-llegar',
    canActivate: [accesoMovird, parqueoExiste],
    loadChildren: () =>
      import('./pages/como-llegar/como-llegar.module').then((m) => m.ComoLlegarPageModule),
  },
  {
    path: 'parqueo/:id',
    canActivate: [accesoMovird, parqueoExiste],
    loadChildren: () =>
      import('./pages/detalles/detalles.module').then((m) => m.DetallesPageModule),
  },
  {
    path: 'tu-ubicacion',
    canActivate: [accesoMovird],
    loadChildren: () =>
      import('./pages/tu-ubicacion/tu-ubicacion.module').then((m) => m.TuUbicacionPageModule),
  },
  {
    path: 'compartir',
    canActivate: [accesoMovird],
    loadChildren: () =>
      import('./pages/compartir/compartir.module').then((m) => m.CompartirPageModule),
  },
  {
    path: 'configuracion',
    canActivate: [accesoMovird],
    loadComponent: () =>
      import('./pages/configuracion/configuracion.page').then((m) => m.ConfiguracionPage),
  },
  {
    path: '**',
    redirectTo: '',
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
