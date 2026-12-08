import { enlaceGoogleMaps, enlaceTelefono, enlaceWaze } from './enlaces';
import { PARQUEOS } from './parqueos';

const centro = PARQUEOS[0];

describe('enlaces', () => {
  it('Google Maps abre la ruta en carro hasta el parqueo', () => {
    const url = new URL(enlaceGoogleMaps(centro));
    expect(url.origin + url.pathname).toBe('https://www.google.com/maps/dir/');
    expect(url.searchParams.get('api')).toBe('1');
    expect(url.searchParams.get('destination')).toBe('19.45003,-70.69638');
    expect(url.searchParams.get('travelmode')).toBe('driving');
    expect(url.searchParams.has('origin')).toBe(false);
  });

  it('Waze empieza a navegar hasta el parqueo', () => {
    const url = new URL(enlaceWaze(centro));
    expect(url.origin + url.pathname).toBe('https://waze.com/ul');
    expect(url.searchParams.get('ll')).toBe('19.45003,-70.69638');
    expect(url.searchParams.get('navigate')).toBe('yes');
  });

  it('el teléfono usa el formato internacional', () => {
    expect(enlaceTelefono(centro)).toBe('tel:+18095550142');
  });
});
