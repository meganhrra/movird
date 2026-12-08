import { Coordenadas, Parqueo } from './parqueos';

// Capacitor abre estos enlaces con la app del sistema (Bridge.launchIntent), sin plugins

function destino({ lat, lng }: Coordenadas): string {
  return encodeURIComponent(`${lat},${lng}`);
}

// Sin origin, Google Maps sale desde la ubicación actual.
// https://developers.google.com/maps/documentation/urls/get-started
export function enlaceGoogleMaps(parqueo: Parqueo): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${destino(parqueo.coordenadas)}&travelmode=driving`;
}

// https://developers.google.com/waze/deeplinks
export function enlaceWaze(parqueo: Parqueo): string {
  return `https://waze.com/ul?ll=${destino(parqueo.coordenadas)}&navigate=yes`;
}

// Formato internacional (RFC 3966) para que el marcador no dependa del país del teléfono
export function enlaceTelefono(parqueo: Parqueo): string {
  return `tel:+1${parqueo.telefono.replace(/\D/g, '')}`;
}
