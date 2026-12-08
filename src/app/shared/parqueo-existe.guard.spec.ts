import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { parqueoExiste } from './parqueo-existe.guard';

describe('parqueoExiste', () => {
  const revisar = (id: string) =>
    TestBed.runInInjectionContext(() =>
      parqueoExiste(
        { paramMap: convertToParamMap({ id }) } as ActivatedRouteSnapshot,
        {} as RouterStateSnapshot,
      ),
    );

  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  it('deja pasar a un parqueo que existe', () => {
    expect(revisar('3')).toBe(true);
  });

  it('manda a Inicio si el parqueo no existe', () => {
    for (const id of ['99', 'abc', '']) {
      const destino = revisar(id) as UrlTree;
      expect(TestBed.inject(Router).serializeUrl(destino)).toBe('/inicio');
    }
  });
});
