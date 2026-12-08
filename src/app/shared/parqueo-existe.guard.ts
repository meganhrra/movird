import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { buscarParqueo } from '../data/parqueos';

// Un enlace viejo o mal escrito (/parqueo/99) lleva a Inicio en vez de una pantalla vacía
export const parqueoExiste: CanActivateFn = (ruta) =>
  buscarParqueo(ruta.paramMap.get('id')) ? true : inject(Router).createUrlTree(['/inicio']);
