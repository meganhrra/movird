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
│   │   ├── problema-bluetooth/ aviso de Bluetooth apagado, sin permiso o no compatible
│   │   └── tarjeta-parqueo/    tarjeta de cada parqueo
│   ├── data/parqueos.ts     datos de demostración
│   ├── pages/
│   │   ├── inicio/
│   │   ├── mapa/
│   │   ├── favoritos/
│   │   ├── compartir/       enviar y recibir parqueos por Bluetooth
│   │   └── resultados/
│   ├── services/
│   │   ├── bluetooth.service.ts       enviar y recibir parqueos por Bluetooth LE
│   │   ├── network.service.ts         estado de la red
│   │   ├── recibidos.service.ts       parqueos compartidos contigo
│   │   ├── almacenamiento.service.ts  Ionic Storage
│   │   ├── favoritos.service.ts       favoritos guardados en el teléfono
│   │   └── sincronizacion.service.ts  cola de pendientes y envío a Firebase
│   ├── shared/              módulo con componentes que usan varias pantallas
│   └── testing/             servicios falsos para las pruebas
├── assets/img/              imágenes del mapa (capturas de Google Maps con los pines)
├── environments/            URL de Firebase
├── theme/variables.scss     colores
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

## Forma de trabajo

- `main` siempre debe compilar. Cada quien trabaja en su rama (`parte-2`, `parte-3`) y la integra con un Pull Request.
- Mensajes de commit cortos y en presente: `feat: ...`, `fix: ...`, `style: ...`, `chore: ...`.
- Usar `@for (item of items; track item.id)` en lugar de `*ngFor`.
- Mantener el encabezado de cada pantalla (`movird-header` con `ion-menu-button`).
- Los colores salen de `variables.scss` (`var(--movird-red)`, `var(--movird-cream)`, ...), no se escriben a mano.
- Ionic se puede importar desde `@ionic/angular` o `@ionic/angular/lazy`; dentro de un mismo archivo, usar solo uno.
- Las pruebas nunca llaman a Firebase: usar `provideHttpClientTesting()` y los servicios falsos de `testing/`.
