import { GOOGLE_MAPS_KEY } from './config.js';

export class MapsLoadError extends Error {}

export function loadGoogleMaps() {
  if (!GOOGLE_MAPS_KEY) return Promise.reject(new MapsLoadError('Add a Google Maps API key in js/google/config.js.'));
  return new Promise((resolve, reject) => {
    window.gm_authFailure = () => reject(new MapsLoadError('Google rejected the API key. Check the key and its referrer restrictions.'));
    window.__mapsReady = async () => {
      await Promise.all(['core', 'maps', 'marker'].map((lib) => google.maps.importLibrary(lib)));
      resolve(google.maps);
    };
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_KEY)}&libraries=geometry,places&loading=async&callback=__mapsReady`;
    s.async = true;
    s.onerror = () => reject(new MapsLoadError('Could not load Google Maps.'));
    document.head.append(s);
  });
}
