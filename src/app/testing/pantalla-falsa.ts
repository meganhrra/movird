import { Provider } from '@angular/core';
import { PLUGIN_PANTALLA, type PluginPantalla } from '../services/pantalla.service';

export class PluginPantallaFalso implements PluginPantalla {
  encendida = false;

  async keepAwake(): Promise<void> {
    this.encendida = true;
  }

  async allowSleep(): Promise<void> {
    this.encendida = false;
  }
}

export function proveerPantallaFalsa(plugin: PluginPantallaFalso): Provider {
  return { provide: PLUGIN_PANTALLA, useValue: plugin };
}
