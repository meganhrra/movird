import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AlertController, NavController } from '@ionic/angular/lazy';
import { UbicacionService } from '../services/ubicacion.service';
import { UbicacionFalsa, proveerUbicacionFalsa } from '../testing/ubicacion-falsa';
import { ConUbicacionDirective } from './con-ubicacion.directive';

@Component({
  imports: [ConUbicacionDirective],
  template: `<button [appConUbicacion]="['/parqueo', 1, 'como-llegar']">Cómo llegar</button>`,
})
class PaginaDePruebaComponent {}

describe('ConUbicacionDirective', () => {
  const navigateForward = vi.fn(async () => true);
  const present = vi.fn(async () => undefined);
  let respuesta: string;
  const create = vi.fn(async (_opciones: { header: string }) => ({
    present,
    onDidDismiss: async () => ({ role: respuesta }),
  }));
  let ubicacion: UbicacionFalsa;

  beforeEach(() => {
    vi.clearAllMocks();
    respuesta = 'cancel';
    TestBed.configureTestingModule({
      providers: [
        proveerUbicacionFalsa(),
        { provide: NavController, useValue: { navigateForward } },
        { provide: AlertController, useValue: { create } },
      ],
    });
    ubicacion = TestBed.inject(UbicacionService) as unknown as UbicacionFalsa;
  });

  async function tocar() {
    const fixture = TestBed.createComponent(PaginaDePruebaComponent);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('button').click();
    await fixture.whenStable();
  }

  it.each(['en-vivo', 'buscando', 'sin-senal'] as const)('con %s abre la pantalla', async (e) => {
    ubicacion.estado.set(e);
    await tocar();
    expect(create).not.toHaveBeenCalled();
    expect(navigateForward).toHaveBeenCalledWith(['/parqueo', 1, 'como-llegar']);
  });

  it.each([
    ['desactivada', 'Ubicación desactivada'],
    ['sin-permiso', 'Falta el permiso de ubicación'],
    ['apagada', 'Ubicación apagada'],
  ] as const)('con la ubicación %s no abre: explica por qué', async (estado, titulo) => {
    ubicacion.estado.set(estado);
    await tocar();
    expect(create.mock.calls[0][0].header).toBe(titulo);
    expect(present).toHaveBeenCalledOnce();
    expect(navigateForward).not.toHaveBeenCalled();
  });

  it('desde el aviso se puede ir a Configuración', async () => {
    ubicacion.estado.set('desactivada');
    respuesta = 'configuracion';
    await tocar();
    expect(navigateForward).toHaveBeenCalledExactlyOnceWith('/configuracion', {
      queryParams: { acceso: 'ubicacion' },
    });
  });

  it('si la encendió sin salir de la app, abre', async () => {
    ubicacion.estado.set('apagada');
    vi.spyOn(ubicacion, 'revisarPermiso').mockImplementation(async () =>
      ubicacion.estado.set('inactivo'),
    );
    await tocar();
    expect(navigateForward).toHaveBeenCalledWith(['/parqueo', 1, 'como-llegar']);
  });
});
