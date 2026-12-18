import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.movird.app',
  appName: 'MoviRD',
  webDir: 'www',
  // OpenStreetMap pide que cada app se identifique al pedir los mosaicos del mapa
  appendUserAgent: 'MoviRD (+https://github.com/meganhrra/movird)',
};

export default config;
