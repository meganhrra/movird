export const environment = {
  production: true,
  // Realtime Database de Firebase donde se sincronizan los datos guardados sin conexión
  firebaseUrl: 'https://movird-b5da8-default-rtdb.firebaseio.com',
  // Mosaicos del mapa (https://operations.osmfoundation.org/policies/tiles/)
  mosaicosMapa: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  // Rutas por calles en carro, del servidor de FOSSGIS con OSRM
  // (https://routing.openstreetmap.de/about.html)
  rutasUrl: 'https://routing.openstreetmap.de/routed-car',
};
