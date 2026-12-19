# MoviRD

App móvil para encontrar parqueos públicos y privados en Santiago de los Caballeros.
Proyecto de Programación de Dispositivos Móviles (ISW-307), UAPA.

> Los parqueos, precios y horarios son datos de demostración.

## Tecnologías

- Ionic 9 + Angular 22 (NgModules)
- Capacitor (Android) con `@capacitor/network` para detectar la conexión
- Ionic Storage para guardar datos en el teléfono
- Firebase Realtime Database para sincronizar los datos guardados sin conexión
- Bluetooth LE (`@capgo/capacitor-bluetooth-low-energy`) para enviar un parqueo a un teléfono cercano
- `@capacitor/geolocation` para la ubicación del teléfono
- Leaflet 1.9 con los mapas de OpenStreetMap
- El servidor de rutas de FOSSGIS (OSRM) para ir por calles
- `@capacitor-community/text-to-speech`, `@capacitor-community/keep-awake` y `@capacitor/haptics` para la voz, la pantalla encendida y la vibración al llegar

## Cómo correrlo

```bash
npm install
ionic serve                  # navegador
ionic capacitor run android  # emulador
```

Antes de subir cambios:

```bash
npm run format
npm run lint
npm test -- --watch=false
ionic build
```

## Estructura

```
src/
├── app/
│   ├── app.component.*      menú lateral y split-pane
│   ├── app-routing.module.ts
│   ├── components/
│   │   ├── compartir-cerca/    ventana para enviar un parqueo por Bluetooth
│   │   ├── estado-red/         banner de conexión (sin conexión, en línea, sincronizado)
│   │   ├── estado-vacio/       aviso cuando no hay nada que mostrar
│   │   ├── hoja-filtros/       filtros del Mapa y de Resultados
│   │   ├── horario-parqueo/    "Abierto las 24 horas", "Cerrado hasta las 7:00 a. m."...
│   │   ├── mapa-parqueo/       mapa pequeño de un parqueo y, en Cómo llegar, el camino desde ti
│   │   ├── problema-bluetooth/ aviso de Bluetooth apagado, sin permiso o no compatible
│   │   └── tarjeta-parqueo/    tarjeta de cada parqueo
│   ├── data/
│   │   ├── parqueos.ts          datos de demostración y filtros
│   │   ├── formato-parqueo.ts   precio, distancia y horario en texto
│   │   ├── enlaces.ts           Google Maps, Waze y teléfono
│   │   ├── geo.ts               distancia con la fórmula de Haversine y radio
│   │   ├── indicaciones.ts      texto y flecha de cada maniobra
│   │   ├── navegacion.ts        avance en la ruta, llegada y parqueos cerca
│   │   └── avisos-de-voz.ts     qué se lee en voz alta y cuándo
│   ├── pages/
│   │   ├── inicio/
│   │   ├── mapa/
│   │   ├── favoritos/
│   │   ├── compartir/       enviar y recibir parqueos por Bluetooth
│   │   ├── resultados/      lista o mapa de los parqueos de cada atajo
│   │   ├── detalles/        /parqueo/:id
│   │   ├── como-llegar/     /parqueo/:id/como-llegar
│   │   └── siguiendo/       /parqueo/:id/siguiendo, con la hoja de Llegaste
│   ├── services/
│   │   ├── bluetooth.service.ts       enviar y recibir parqueos por Bluetooth LE
│   │   ├── network.service.ts         estado de la red
│   │   ├── recibidos.service.ts       parqueos compartidos contigo
│   │   ├── almacenamiento.service.ts  Ionic Storage
│   │   ├── favoritos.service.ts       favoritos guardados en el teléfono
│   │   ├── reloj.service.ts           hora actual para "Abierto" y "Cerrado"
│   │   ├── ubicacion.service.ts       posición, permiso y rastreo del GPS
│   │   ├── ruta.service.ts            ruta por calles del servidor de FOSSGIS
│   │   ├── voz.service.ts             leer las indicaciones en voz alta
│   │   ├── pantalla.service.ts        mantener la pantalla encendida
│   │   ├── vibracion.service.ts       vibrar al llegar
│   │   └── sincronizacion.service.ts  cola de pendientes y envío a Firebase
│   ├── shared/              pipes, guard de /parqueo/:id, aviso de favoritos y capas del mapa (mapa-osm.ts)
│   └── testing/             servicios falsos para las pruebas
├── assets/img/              foto de Detalles
├── environments/            URL de Firebase y de los mosaicos del mapa
├── theme/variables.scss     colores, esquinas y sombras
└── global.scss              fuentes y estilos generales
```

## Modo sin conexión

- Cada cambio se guarda primero en el teléfono (Ionic Storage) y se anota en una cola de pendientes.
- Con internet, la cola se envía a Firebase enseguida; sin internet, se envía sola al volver la conexión o al abrir la app.
- Si el envío falla, se reintenta a los 5 s, 10 s, 20 s... hasta cada 5 minutos.
- Para sincronizar otro tipo de dato: agregarlo a `COLECCIONES` en `sincronizacion.service.ts`, anotar sus cambios con `agregar()` desde su servicio (como `favoritos.service.ts`) y permitir su ruta en las reglas de Firebase Realtime Database.

## Compartir por Bluetooth

- La sección **Compartir** del menú tiene tres pestañas: **Recibir**, **Enviar** e **Historial** (los parqueos compartidos contigo, guardados en el teléfono). También se puede enviar con la pulsación larga de una tarjeta.
- Quien recibe se anuncia y monta un servidor GATT; quien envía lo busca, se conecta y le escribe el id del parqueo. No hace falta internet ni vincular los teléfonos.
- Se usa `@capgo/capacitor-bluetooth-low-energy` porque `@capacitor-community/bluetooth-le` no puede anunciarse. `@capacitor/device` da la versión de Android (hasta Android 11, buscar necesita la ubicación encendida).
- Android: los permisos están en `AndroidManifest.xml`. iOS: hay que agregar la plataforma (`npx cap add ios`, necesita una Mac) y la clave `NSBluetoothAlwaysUsageDescription` en `Info.plist`.
- En el navegador no está disponible: la Web Bluetooth API no puede anunciarse.

## Ubicación

- `UbicacionService` guarda la última posición del teléfono y avisa si falta el permiso, la ubicación está apagada o no hay señal. El permiso se pide al usar la ubicación, no al abrir la app.
- `seguir()` devuelve la función que detiene el rastreo. Una página la llama en `ionViewWillLeave`, porque Ionic no la destruye al navegar hacia adelante; una hoja o un componente, en `ngOnDestroy`.
- Android: los permisos están en `AndroidManifest.xml`. iOS: hacen falta `NSLocationWhenInUseUsageDescription` y `NSLocationAlwaysAndWhenInUseUsageDescription` en `Info.plist`.
- En el navegador, el permiso lo pide el propio navegador y solo funciona con HTTPS o en `localhost`.

## Mapa

- Leaflet con los mosaicos de OpenStreetMap. Su política pide la dirección `https://tile.openstreetmap.org/{z}/{x}/{y}.png` (está en `environments/`), la atribución siempre visible y que la app se identifique (`appendUserAgent` en `capacitor.config.ts`). También recomienda un enlace para reportar errores del mapa. No permite guardar el mapa para usarlo sin conexión.
- `shared/mapa-osm.ts` crea los mapas, los marcadores y tu punto con el círculo de precisión y la flecha del rumbo. Sus estilos están en `global.scss`, porque Leaflet los crea fuera de los componentes.
- Los mapas pequeños (Inicio y Detalles) están quietos y sin enlaces, porque se tocan para abrir el Mapa. Los enlaces a la licencia y para reportar errores están en el Mapa.
- En el Mapa se desactiva el gesto que abre el menú, para poder mover el mapa desde el borde.

## Detalles y Cómo llegar

- Detalles abre en `/parqueo/:id`. Si el parqueo no existe (un enlace viejo, por ejemplo), la app vuelve a Inicio.
- "Llamar", Google Maps y Waze son enlaces normales (`tel:` y las direcciones de cada app). Capacitor los abre con la app del teléfono, sin plugins.
- Las calles y coordenadas son reales (OpenStreetMap). Los precios y los teléfonos son de demostración (los 555-01xx están reservados para ejemplos).
- Cómo llegar muestra el camino por calles desde tu ubicación, con lo que mide y el tiempo. Si el servidor de rutas no responde, muestra la línea recta. "Seguir en MoviRD" abre la navegación; también se puede ir con Google Maps o Waze.
- La foto de Detalles es de Unsplash (Benjamin Lehman) y se muestra como "Foto ilustrativa".

## Navegación

- La ruta sale del servidor de FOSSGIS (`routing.openstreetmap.de`, con OSRM y los datos de OpenStreetMap). Sus reglas: como mucho una petición por segundo, la atribución y el enlace para reportar errores visibles, y un User-Agent válido (`appendUserAgent`). `RutaService` espera 1 s entre peticiones y deja de esperar a los 10 s.
- Para calcularla, la app envía tu ubicación y la del parqueo a ese servidor, que guarda las peticiones en su registro. No se envía nada más.
- Siguiendo lee la ubicación cada 2 s. Arriba va la próxima maniobra (al tocarla se abre la lista completa) y abajo lo que falta y la hora de llegada. Si te sales más de 40 m del camino (o más que la precisión del GPS, si es peor), pide otra ruta, como mucho cada 10 s; sin ruta, guía en línea recta y vuelve a probar a los 30 s.
- El mapa va con el norte arriba y tu flecha marca el rumbo. Si lo mueves con el dedo, deja de seguirte hasta "Volver a centrar".
- La voz lee cada maniobra al quedar como la próxima, a 250 m y a 60 m, en el español que tenga el teléfono. Si se apaga, queda apagada también para la próxima vez. Mientras se ve Siguiendo, la pantalla no se apaga sola.
- Llegaste cuando estás a menos de 50 m y vas a menos de 10 km/h (si el teléfono no da la velocidad, después de 3 segundos cerca): vibra, lo dice y pregunta "¿Había espacio?". Si no había, muestra los parqueos abiertos más cercanos (hasta tres, a menos de 1 km). Por ahora la respuesta no se guarda.

## Forma de trabajo

- `main` siempre debe compilar. Cada quien trabaja en su rama (`parte-2`, `parte-3`) y la integra con un Pull Request.
- Mensajes de commit cortos y en presente: `feat: ...`, `fix: ...`, `style: ...`, `chore: ...`.
- Usar `@for (item of items; track item.id)` en lugar de `*ngFor`.
- Mantener el encabezado de cada pantalla (`movird-header` con `ion-menu-button`).
- Los colores salen de `variables.scss` (`var(--movird-red)`, `var(--movird-cream)`, ...), no se escriben a mano.
- Ionic se puede importar desde `@ionic/angular` o `@ionic/angular/lazy`; dentro de un mismo archivo, usar solo uno.
- Las pruebas nunca llaman a Firebase: usar `provideHttpClientTesting()` y los servicios falsos de `testing/`.
