import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EstadoUbicacion, UbicacionService } from '../../services/ubicacion.service';
import { AvisoUbicacionMapaComponent } from './aviso-ubicacion-mapa.component';

describe('AvisoUbicacionMapaComponent', () => {
  let fixture: ComponentFixture<AvisoUbicacionMapaComponent>;
  const estado = signal<EstadoUbicacion>('en-vivo');
  let terminar: () => void;
  const pedir = vi.fn(() => {
    estado.set('buscando');
    return new Promise<void>((listo) => (terminar = listo));
  });
  const aviso = () => (fixture.nativeElement as HTMLElement).querySelector('.aviso');

  beforeEach(() => {
    estado.set('en-vivo');
    TestBed.configureTestingModule({
      imports: [AvisoUbicacionMapaComponent],
      providers: [provideRouter([]), { provide: UbicacionService, useValue: { estado, pedir } }],
    });
    fixture = TestBed.createComponent(AvisoUbicacionMapaComponent);
    fixture.detectChanges();
  });

  it('sin problema no muestra nada, ni la primera vez que busca', () => {
    expect(aviso()).toBeNull();
    estado.set('buscando');
    fixture.detectChanges();
    expect(aviso()).toBeNull();
  });

  it('al reintentar dice que está buscando y, si vuelve a fallar, avisa otra vez', async () => {
    estado.set('sin-senal');
    fixture.detectChanges();
    aviso()!.querySelector<HTMLElement>('ion-button')!.click();
    fixture.detectChanges();
    expect(pedir).toHaveBeenCalledOnce();
    expect(aviso()?.textContent).toContain('Buscando tu ubicación…');

    estado.set('sin-senal');
    terminar();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(aviso()?.textContent).toContain('No pudimos encontrar tu ubicación');
  });

  it.each([
    ['sin-permiso', 'settings-outline'],
    ['sin-senal', 'refresh-outline'],
  ] as const)('con %s el botón lleva el ícono %s', (problema, icono) => {
    estado.set(problema);
    fixture.detectChanges();
    expect(aviso()?.querySelector<HTMLIonIconElement>('ion-button ion-icon')?.name).toBe(icono);
  });

  it('solo se puede cerrar donde la pantalla lo permite, y nunca un problema de permiso', () => {
    estado.set('sin-senal');
    fixture.detectChanges();
    expect(aviso()?.querySelector('.cerrar')).toBeNull();

    fixture.componentRef.setInput('cerrable', true);
    fixture.detectChanges();
    expect(aviso()?.querySelector('.cerrar')).not.toBeNull();

    estado.set('sin-permiso');
    fixture.detectChanges();
    expect(aviso()?.querySelector('.cerrar')).toBeNull();
  });
});
