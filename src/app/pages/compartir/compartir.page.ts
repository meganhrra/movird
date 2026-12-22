import {
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import {
  AlertController,
  ModalController,
  ScrollCustomEvent,
  SegmentValue,
  ToastController,
} from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  bluetoothOutline,
  downloadOutline,
  heartOutline,
  mapOutline,
  paperPlaneOutline,
  refreshOutline,
  stopCircleOutline,
  timeOutline,
  trashOutline,
} from 'ionicons/icons';
import { abrirEnviarParqueo } from '../../components/compartir-cerca/compartir-cerca.component';
import {
  TITULOS_PROBLEMA,
  esProblemaBluetooth,
} from '../../components/problema-bluetooth/problema-bluetooth.component';
import { PARQUEOS, coincideBusqueda, type Parqueo } from '../../data/parqueos';
import { BluetoothService } from '../../services/bluetooth.service';
import { FavoritosService } from '../../services/favoritos.service';
import { RecibidosService, haceCuanto, type Recibido } from '../../services/recibidos.service';
import { RelojService } from '../../services/reloj.service';
import { MENSAJE_SIN_CONEXION } from '../../services/sincronizacion.service';

const PESTANAS = ['recibir', 'enviar', 'historial'] as const;
type Pestana = (typeof PESTANAS)[number];

function esPestana(valor: unknown): valor is Pestana {
  return PESTANAS.includes(valor as Pestana);
}

@Component({
  selector: 'app-compartir',
  templateUrl: './compartir.page.html',
  styleUrls: ['./compartir.page.scss'],
  standalone: false,
})
export class CompartirPage {
  private router = inject(Router);

  gestionarPermiso(acceso: 'ubicacion' | 'bluetooth') {
    void this.router.navigate(['/configuracion'], { queryParams: { acceso } });
  }
  private modalCtrl = inject(ModalController);
  private toastCtrl = inject(ToastController);
  private alertCtrl = inject(AlertController);
  private bluetooth = inject(BluetoothService);
  private favoritos = inject(FavoritosService);
  private recibidos = inject(RecibidosService);
  private reloj = inject(RelojService);

  readonly disponible = this.bluetooth.disponible;
  readonly estado = this.bluetooth.estado;
  readonly recibido = this.bluetooth.recibido;
  readonly historial = this.recibidos.lista;
  readonly pestana = signal<Pestana>('recibir');
  // Se guarda aparte porque reenviarlo desde su tarjeta cambia el estado del Bluetooth
  readonly mostrado = signal<Parqueo | null>(null);
  readonly busqueda = signal('');
  readonly hayProblema = computed(() => esProblemaBluetooth(this.estado()));

  // Para enviar, los favoritos van primero porque son los que más se comparten
  readonly gruposParaEnviar = computed(() => {
    const texto = this.busqueda();
    const favoritos = this.favoritos.lista();
    const otros = PARQUEOS.filter((p) => !favoritos.includes(p));
    return [
      { titulo: 'Tus favoritos', parqueos: favoritos },
      { titulo: 'Otros parqueos', parqueos: otros },
    ]
      .map((grupo) => ({
        ...grupo,
        parqueos: grupo.parqueos.filter((p) => coincideBusqueda(p, texto)),
      }))
      .filter((grupo) => grupo.parqueos.length > 0);
  });

  readonly historialFiltrado = computed(() => {
    const texto = this.busqueda();
    return this.historial().filter((r) => coincideBusqueda(r.parqueo, texto));
  });

  // Lo que anuncia el lector de pantalla cuando cambia el estado de Recibir
  readonly mensaje = computed(() => {
    const estado = this.estado();
    switch (estado) {
      case 'preparando':
        return 'Preparando el Bluetooth';
      case 'esperando':
        return 'Esperando un parqueo';
      case 'recibido':
        return `Te enviaron ${this.recibido()?.nombre ?? 'un parqueo'}`;
      case 'tiempo-agotado':
        return 'No llegó ningún parqueo';
      case 'error':
        return 'No se pudo preparar el Bluetooth';
      default:
        return TITULOS_PROBLEMA[estado] ?? '';
    }
  });

  private controles = viewChild<ElementRef<HTMLElement>>('controles');
  // Los controles llegaron arriba: las tarjetas se desvanecen al pasar por debajo
  readonly fijos = signal(false);

  constructor() {
    addIcons({
      alertCircleOutline,
      bluetoothOutline,
      downloadOutline,
      heartOutline,
      mapOutline,
      paperPlaneOutline,
      refreshOutline,
      stopCircleOutline,
      timeOutline,
      trashOutline,
    });

    // Cada parqueo que llega se muestra y queda en el historial, aunque se salga de la pantalla
    effect(() => {
      const parqueo = this.recibido();
      if (this.estado() === 'recibido' && parqueo) {
        untracked(() => {
          this.mostrado.set(parqueo);
          void this.recibidos.agregar(parqueo);
        });
      }
    });
  }

  // Ionic guarda las pantallas en memoria: solo se recibe mientras esta se ve
  ionViewDidEnter() {
    if (this.pestana() === 'recibir') {
      this.recibir();
    }
  }

  alDeslizar(evento: ScrollCustomEvent) {
    const controles = this.controles()?.nativeElement;
    const contenido = evento.target as HTMLElement;
    this.fijos.set(
      !!controles &&
        evento.detail.scrollTop > 0 &&
        controles.getBoundingClientRect().top <= contenido.getBoundingClientRect().top + 1,
    );
  }

  ionViewWillLeave() {
    void this.bluetooth.detener();
  }

  // Solo se recibe en la pestaña Recibir; en las demás se deja de anunciar
  cambiarPestana(valor?: SegmentValue) {
    if (!esPestana(valor)) {
      return;
    }
    this.pestana.set(valor);
    this.busqueda.set('');
    if (valor === 'recibir') {
      this.recibir();
    } else {
      void this.bluetooth.detener();
    }
  }

  recibir() {
    this.mostrado.set(null);
    if (this.disponible) {
      void this.bluetooth.recibir();
    }
  }

  detener() {
    void this.bluetooth.detener();
  }

  enviar(parqueo: Parqueo) {
    void abrirEnviarParqueo(this.modalCtrl, parqueo);
  }

  esFavorito(id: number): boolean {
    return this.favoritos.esFavorito(id);
  }

  async guardar(parqueo: Parqueo) {
    const { sinConexion } = await this.favoritos.cambiar(parqueo.id, true);
    // Como en la tarjeta: el aviso sin conexión es más largo, así que dura más
    await this.avisar(
      sinConexion ? MENSAJE_SIN_CONEXION : 'Guardado en favoritos',
      sinConexion ? 3000 : 2000,
    );
  }

  async descartar(parqueo: Parqueo) {
    await this.recibidos.quitar(parqueo.id);
    await this.avisar('Parqueo descartado');
    this.recibir();
  }

  async quitarDelHistorial({ parqueo, fecha }: Recibido) {
    await this.recibidos.quitar(parqueo.id);
    const aviso = await this.toastCtrl.create({
      message: `${parqueo.nombre} se quitó del historial`,
      duration: 3000,
      position: 'bottom',
      buttons: [
        {
          text: 'Deshacer',
          handler: () => {
            void this.recibidos.agregar(parqueo, fecha);
          },
        },
      ],
    });
    await aviso.present();
  }

  verEnMapa(id: number) {
    void this.router.navigate(['/mapa'], { queryParams: { id } });
  }

  haceCuanto(fecha: number): string {
    return haceCuanto(fecha, this.reloj.ahora().getTime());
  }

  async borrarHistorial() {
    const alerta = await this.alertCtrl.create({
      header: '¿Borrar el historial?',
      message: 'Se quitarán los parqueos de esta lista. Tus favoritos no cambiarán.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Borrar',
          role: 'destructive',
          handler: () => {
            void this.recibidos.borrarTodo();
          },
        },
      ],
    });
    await alerta.present();
  }

  private async avisar(mensaje: string, duracion = 2000) {
    const aviso = await this.toastCtrl.create({
      message: mensaje,
      duration: duracion,
      position: 'bottom',
    });
    await aviso.present();
  }
}
