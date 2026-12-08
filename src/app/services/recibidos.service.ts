import { Injectable, computed, inject, signal } from '@angular/core';
import { PARQUEOS, type Parqueo } from '../data/parqueos';
import { AlmacenamientoService } from './almacenamiento.service';

const CLAVE = 'recibidos';
export const MAXIMO_RECIBIDOS = 20;

export interface Recibido {
  parqueo: Parqueo;
  fecha: number; // milisegundos (Date.now())
}

interface Guardado {
  id: number;
  fecha: number;
}

// Lo guardado puede venir de una versión vieja de la app: solo se aceptan parqueos que existen
function esGuardadoValido(valor: unknown): valor is Guardado {
  const guardado = valor as Guardado;
  return (
    typeof guardado?.id === 'number' &&
    typeof guardado.fecha === 'number' &&
    PARQUEOS.some((p) => p.id === guardado.id)
  );
}

// "hace un momento", "hace 5 minutos", "ayer"...
export function haceCuanto(fecha: number, ahora = Date.now()): string {
  const formato = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });
  // Si la hora del teléfono cambió, una fecha "futura" cuenta como reciente
  const minutos = Math.min(0, Math.round((fecha - ahora) / 60_000));
  if (minutos === 0) {
    return 'hace un momento';
  }
  if (Math.abs(minutos) < 60) {
    return formato.format(minutos, 'minute');
  }
  const horas = Math.round(minutos / 60);
  if (Math.abs(horas) < 24) {
    return formato.format(horas, 'hour');
  }
  return formato.format(Math.round(horas / 24), 'day');
}

// Parqueos que otros teléfonos le enviaron a este por Bluetooth, del más nuevo al más viejo
@Injectable({
  providedIn: 'root',
})
export class RecibidosService {
  private almacenamiento = inject(AlmacenamientoService);

  private guardados = signal<readonly Guardado[]>([]);

  readonly lista = computed<Recibido[]>(() =>
    this.guardados().map(({ id, fecha }) => ({
      parqueo: PARQUEOS.find((p) => p.id === id)!,
      fecha,
    })),
  );

  readonly cargado = this.cargar();

  // Si el parqueo ya estaba, no se repite. La lista queda ordenada por fecha,
  // así "Deshacer" (que lo agrega con su fecha de antes) lo devuelve a su lugar
  async agregar(parqueo: Parqueo, fecha = Date.now()): Promise<void> {
    await this.cargado;
    this.guardados.update((lista) =>
      [...lista.filter((r) => r.id !== parqueo.id), { id: parqueo.id, fecha }]
        .sort((a, b) => b.fecha - a.fecha)
        .slice(0, MAXIMO_RECIBIDOS),
    );
    await this.guardar();
  }

  async quitar(id: number): Promise<void> {
    await this.cargado;
    this.guardados.update((lista) => lista.filter((r) => r.id !== id));
    await this.guardar();
  }

  async borrarTodo(): Promise<void> {
    await this.cargado;
    this.guardados.set([]);
    await this.guardar();
  }

  private guardar(): Promise<void> {
    return this.almacenamiento.guardar(CLAVE, this.guardados());
  }

  private async cargar(): Promise<void> {
    const guardados = await this.almacenamiento.obtener<unknown>(CLAVE);
    if (Array.isArray(guardados)) {
      this.guardados.set(guardados.filter(esGuardadoValido).slice(0, MAXIMO_RECIBIDOS));
    }
  }
}
