// En MoviRD cada ícono acompaña un texto o un botón con nombre, así que debe ir oculto
// para el lector de pantalla; si no, lo anuncia como una imagen sin nombre
export function iconosSinOcultar(raiz: HTMLElement): string[] {
  return Array.from(raiz.querySelectorAll('ion-icon:not([aria-hidden="true"])')).map(
    (icono) => icono.getAttribute('name') ?? 'sin nombre',
  );
}
