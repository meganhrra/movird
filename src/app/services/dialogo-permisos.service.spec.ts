import { TestBed } from '@angular/core/testing';
import { AlertController } from '@ionic/angular/lazy';
import { Acceso, DialogoPermisosService } from './dialogo-permisos.service';

describe('DialogoPermisosService', () => {
  let rol: string;
  const create = vi.fn(async (_opciones: { header: string; message: string }) => ({
    present: async () => undefined,
    onDidDismiss: async () => ({ role: rol }),
  }));

  beforeEach(() => {
    create.mockClear();
    TestBed.configureTestingModule({
      providers: [{ provide: AlertController, useValue: { create } }],
    });
  });

  it.each<[Acceso, string]>([
    ['ubicacion', 'la ubicación'],
    ['movimiento', 'el sensor de movimiento'],
    ['bluetooth', 'el Bluetooth'],
  ])('para %s pregunta y dice para qué se usa', async (acceso, nombre) => {
    rol = 'confirmar';
    expect(await TestBed.inject(DialogoPermisosService).confirmar(acceso)).toBe(true);
    expect(create.mock.calls[0][0].header).toBe(`¿Permitir ${nombre} en MoviRD?`);
    expect(create.mock.calls[0][0].message).toContain('MoviRD l');
  });

  it.each(['cancel', 'backdrop'])('cerrarlo con «%s» no da el permiso', async (cierre) => {
    rol = cierre;
    expect(await TestBed.inject(DialogoPermisosService).confirmar('ubicacion')).toBe(false);
  });
});
