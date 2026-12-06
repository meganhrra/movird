import { HttpClient } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { environment } from '../../environments/environment';
import { AlmacenamientoService } from './almacenamiento.service';
import { NetworkService } from './network.service';

const CLAVE = 'pendientes';

export const MENSAJE_SIN_CONEXION = 'Estás sin conexión, tus datos se guardarán localmente.';

// Tipos de datos que se sincronizan; cada uno va a su propia ruta en Firebase Realtime Database
// (/favoritos.json). Para sincronizar otro tipo de dato hay que agregarlo aquí, anotar sus cambios
// con agregar() desde su servicio (como FavoritosService) y permitir su ruta en las reglas.
export const COLECCIONES = ['favoritos'] as const;
export type Coleccion = (typeof COLECCIONES)[number];

// Tipo de dato -> id -> último valor
export type Pendientes = Readonly<Partial<Record<Coleccion, Readonly<Record<string, unknown>>>>>;

// Si el envío falla se reintenta a los 5 s, 10 s, 20 s... hasta un máximo de 5 minutos
export const ESPERA_INICIAL_MS = 5_000;
export const ESPERA_MAXIMA_MS = 5 * 60_000;
// Con un WiFi sin internet la petición puede quedarse colgada; pasado este tiempo cuenta como fallo
export const TIEMPO_MAXIMO_ENVIO_MS = 10_000;

@Injectable({
  providedIn: 'root',
})
export class SincronizacionService {
  private almacenamiento = inject(AlmacenamientoService);
  private http = inject(HttpClient);
  private red = inject(NetworkService);

  // Se guarda el estado final de cada dato y no cada toque: si alguien marca y desmarca
  // el mismo favorito sin conexión, al servidor solo le llega el último valor
  private _pendientes = signal<Pendientes>({});
  readonly pendientes = this._pendientes.asReadonly();

  // Cuándo se enviaron por última vez cambios que estaban esperando; el banner lo usa para avisar
  private _ultimaSincronizacion = signal<number | null>(null);
  readonly ultimaSincronizacion = this._ultimaSincronizacion.asReadonly();

  readonly cargado = this.cargar();

  private enviando = false;
  private repetirAlTerminar = false;
  private avisarAlRepetir = false;
  private intentosFallidos = 0;
  private reintento?: ReturnType<typeof setTimeout>;

  constructor() {
    // Al volver la conexión se envía lo pendiente; sin conexión no tiene sentido reintentar
    let estabaConectado: boolean | undefined;
    effect(() => {
      const conectado = this.red.conectado();
      if (!conectado) {
        this.cancelarReintento();
      } else if (estabaConectado === false) {
        void this.sincronizar({ avisar: true });
      }
      estabaConectado = conectado;
    });

    // Al abrir la app se envía lo que haya quedado pendiente de la última vez
    void this.cargado.then(() => this.sincronizar({ avisar: true }));
  }

  async agregar(coleccion: Coleccion, id: string | number, valor: unknown): Promise<void> {
    await this.cargado;
    this._pendientes.update((pendientes) => ({
      ...pendientes,
      [coleccion]: { ...pendientes[coleccion], [id]: valor },
    }));
    // La cola también va al almacenamiento para no perderla si se cierra la app sin conexión
    await this.guardarCola();
  }

  // Con avisar: true, si se envía algo el banner muestra "Datos sincronizados"
  async sincronizar({ avisar = false } = {}): Promise<void> {
    await this.cargado;

    // Si la red va y viene rápido, no se manda dos veces lo mismo: se repite al terminar
    if (this.enviando) {
      this.repetirAlTerminar = true;
      this.avisarAlRepetir ||= avisar;
      return;
    }
    if (!this.red.conectado() || !this.hayPendientes()) {
      return;
    }

    this.cancelarReintento();
    this.enviando = true;
    try {
      for (const coleccion of COLECCIONES) {
        const cambios = this._pendientes()[coleccion];
        if (!cambios || Object.keys(cambios).length === 0) {
          continue;
        }
        // PATCH escribe el estado final de cada id; si se envía dos veces, no se duplica nada
        await firstValueFrom(
          this.http
            .patch(`${environment.firebaseUrl}/${coleccion}.json`, cambios)
            .pipe(timeout(TIEMPO_MAXIMO_ENVIO_MS)),
        );
        // La cola solo se vacía cuando Firebase confirma que recibió los datos
        this.quitarEnviados(coleccion, cambios);
        await this.guardarCola();
      }
      this.intentosFallidos = 0;
      if (avisar) {
        this._ultimaSincronizacion.set(Date.now());
      }
    } catch {
      // Sin internet real o Firebase no respondió: los datos siguen en la cola
      this.programarReintento(avisar);
    } finally {
      this.enviando = false;
    }

    if (this.repetirAlTerminar) {
      const avisarDeNuevo = this.avisarAlRepetir;
      this.repetirAlTerminar = false;
      this.avisarAlRepetir = false;
      await this.sincronizar({ avisar: avisarDeNuevo });
    }
  }

  private hayPendientes(): boolean {
    return Object.values(this._pendientes()).some(
      (cambios) => !!cambios && Object.keys(cambios).length > 0,
    );
  }

  // Si el usuario cambió un dato mientras se enviaba, ese cambio nuevo se queda en la cola
  private quitarEnviados(coleccion: Coleccion, enviados: Readonly<Record<string, unknown>>) {
    this._pendientes.update((pendientes) => {
      const restantes = Object.fromEntries(
        Object.entries(pendientes[coleccion] ?? {}).filter(
          ([id, valor]) => !Object.is(valor, enviados[id]),
        ),
      );
      return { ...pendientes, [coleccion]: restantes };
    });
  }

  private programarReintento(avisar: boolean) {
    if (!this.red.conectado()) {
      return;
    }
    const espera = Math.min(ESPERA_INICIAL_MS * 2 ** this.intentosFallidos, ESPERA_MAXIMA_MS);
    this.intentosFallidos++;
    this.reintento = setTimeout(() => void this.sincronizar({ avisar }), espera);
  }

  private cancelarReintento() {
    clearTimeout(this.reintento);
    this.reintento = undefined;
  }

  private guardarCola(): Promise<void> {
    return this.almacenamiento.guardar(CLAVE, this._pendientes());
  }

  private async cargar(): Promise<void> {
    const guardados = await this.almacenamiento.obtener<Record<string, unknown>>(CLAVE);
    if (!guardados) {
      return;
    }
    // Solo se cargan los tipos de datos conocidos; cualquier otra cosa guardada se ignora
    const conocidos = Object.fromEntries(
      Object.entries(guardados).filter(
        ([clave, valor]) =>
          (COLECCIONES as readonly string[]).includes(clave) &&
          typeof valor === 'object' &&
          valor !== null,
      ),
    );
    this._pendientes.set(conocidos as Pendientes);
  }
}
