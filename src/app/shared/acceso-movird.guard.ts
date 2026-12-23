import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { SesionService } from '../services/sesion.service';

export const accesoMovird: CanActivateFn = () => {
  const sesion = inject(SesionService);
  const router = inject(Router);
  return sesion.puedeEntrar() || router.createUrlTree(['/bienvenida']);
};
