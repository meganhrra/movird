import { TestBed } from '@angular/core/testing';
import type { ConnectionStatus } from '@capacitor/network';

import { NetworkService, PLUGIN_RED, type PluginRed } from './network.service';

describe('NetworkService', () => {
  let avisarCambio: (estado: ConnectionStatus) => void;

  beforeEach(() => {
    // Plugin simulado: la app abre sin conexión y se guarda el listener para avisar cambios
    const pluginFalso = {
      getStatus: async () => ({ connected: false, connectionType: 'none' }),
      addListener: async (_evento: string, listener: (estado: ConnectionStatus) => void) => {
        avisarCambio = listener;
        return { remove: async () => undefined };
      },
    } as unknown as PluginRed;

    TestBed.configureTestingModule({
      providers: [{ provide: PLUGIN_RED, useValue: pluginFalso }],
    });
  });

  it('toma el estado de la red al abrir la app', async () => {
    const servicio = TestBed.inject(NetworkService);

    await vi.waitFor(() => expect(servicio.conectado()).toBe(false));
    expect(servicio.tipoConexion()).toBe('none');
  });

  it('se actualiza cuando el plugin avisa un cambio', async () => {
    const servicio = TestBed.inject(NetworkService);
    await vi.waitFor(() => expect(servicio.conectado()).toBe(false));

    avisarCambio({ connected: true, connectionType: 'wifi' });

    expect(servicio.conectado()).toBe(true);
    expect(servicio.tipoConexion()).toBe('wifi');
  });
});
