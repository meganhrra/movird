// En MoviRD cada ícono acompaña un texto o un botón con nombre, así que debe ir oculto
// para el lector de pantalla; si no, lo anuncia como una imagen sin nombre
export function iconosSinOcultar(raiz: HTMLElement): string[] {
  return Array.from(raiz.querySelectorAll('ion-icon:not([aria-hidden="true"])')).map(
    (icono) => icono.getAttribute('name') ?? 'sin nombre',
  );
}

// Quien usa lector de pantalla navega por títulos: pasar de h1 a h3 le hace pensar que se
// saltó una sección. Una ventana sobre una pantalla con h1 empieza en h2
export function titulosQueSaltan(raiz: HTMLElement, primerNivel = 1): string[] {
  let anterior = primerNivel - 1;
  const saltan: string[] = [];
  for (const titulo of Array.from(raiz.querySelectorAll('h1, h2, h3, h4, h5, h6'))) {
    const nivel = Number(titulo.tagName[1]);
    if (nivel > anterior + 1) saltan.push(titulo.textContent?.trim() ?? '');
    anterior = nivel;
  }
  return saltan;
}
