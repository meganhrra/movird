// This file can be replaced during build by using the `fileReplacements` array.
// `ng build` replaces `environment.ts` with `environment.prod.ts`.
// The list of file replacements can be found in `angular.json`.

export const environment = {
  production: false,
  // Realtime Database de Firebase donde se sincronizan los datos guardados sin conexión
  firebaseUrl: 'https://movird-b5da8-default-rtdb.firebaseio.com',
  // Mosaicos del mapa (https://operations.osmfoundation.org/policies/tiles/)
  mosaicosMapa: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  // Rutas por calles en carro, del servidor de FOSSGIS con OSRM
  // (https://routing.openstreetmap.de/about.html)
  rutasUrl: 'https://routing.openstreetmap.de/routed-car',
};

/*
 * For easier debugging in development mode, you can import the following file
 * to ignore zone related error stack frames such as `zone.run`, `zoneDelegate.invokeTask`.
 *
 * This import should be commented out in production mode because it will have a negative impact
 * on performance if an error is thrown.
 */
// import 'zone.js/plugins/zone-error';  // Included with Angular CLI.
