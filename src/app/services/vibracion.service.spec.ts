import { TestBed } from '@angular/core/testing';
import { NotificationType } from '@capacitor/haptics';
import { PluginVibracionFalso, proveerVibracionFalsa } from '../testing/vibracion-falsa';
import { VibracionService } from './vibracion.service';

describe('VibracionService', () => {
  let plugin: PluginVibracionFalso;

  beforeEach(() => {
    plugin = new PluginVibracionFalso();
    TestBed.configureTestingModule({ providers: [proveerVibracionFalsa(plugin)] });
  });

  it('vibra como aviso de éxito', async () => {
    await TestBed.inject(VibracionService).exito();

    expect(plugin.vibraciones).toEqual([{ type: NotificationType.Success }]);
  });

  it('si el equipo no vibra, no falla', async () => {
    plugin.notification = () => Promise.reject(new Error('Not implemented on web.'));

    await expect(TestBed.inject(VibracionService).exito()).resolves.toBeUndefined();
  });
});
