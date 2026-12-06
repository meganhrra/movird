# MoviRD

App móvil para encontrar parqueos públicos y privados en Santiago de los Caballeros.
Proyecto de Programación de Dispositivos Móviles (ISW-307), UAPA.

> Los parqueos, precios y horarios son datos de demostración.

## Tecnologías

- Ionic 9 + Angular 22 (NgModules)
- Capacitor (Android) con `@capacitor/network` para detectar la conexión
- Ionic Storage para guardar datos en el teléfono
- Firebase Realtime Database para sincronizar los datos guardados sin conexión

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
│   │   ├── estado-red/      banner de conexión (sin conexión, en línea, sincronizado)
│   │   └── tarjeta-parqueo/ tarjeta de cada parqueo
│   ├── data/parqueos.ts     datos de demostración
│   ├── pages/
│   │   ├── inicio/
│   │   ├── mapa/
│   │   ├── favoritos/
│   │   └── resultados/
│   ├── services/
│   │   ├── network.service.ts         estado de la red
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

## Forma de trabajo

- `main` siempre debe compilar. Cada quien trabaja en su rama (`parte-2`, `parte-3`) y la integra con un Pull Request.
- Mensajes de commit cortos y en presente: `feat: ...`, `fix: ...`, `style: ...`, `chore: ...`.
- Usar `@for (item of items; track item.id)` en lugar de `*ngFor`.
- Mantener el encabezado de cada pantalla (`movird-header` con `ion-menu-button`).
- Los colores salen de `variables.scss` (`var(--movird-red)`, `var(--movird-cream)`, ...), no se escriben a mano.
- Ionic se puede importar desde `@ionic/angular` o `@ionic/angular/lazy`; dentro de un mismo archivo, usar solo uno.
- Las pruebas nunca llaman a Firebase: usar `provideHttpClientTesting()` y los servicios falsos de `testing/`.
