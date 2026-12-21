import { Component, State, h } from '@stencil/core';
import { GOOGLE_MAPS_KEY } from '../lib/google/config.js';
import { Engine } from './snippets';

const pickEngine = (): Engine => {
  const asked = new URLSearchParams(location.search).get('map');
  if (asked === 'google' || asked === 'leaflet') return asked;
  return GOOGLE_MAPS_KEY ? 'google' : 'leaflet';
};

const loadScript = (src: string) => new Promise<void>((resolve, reject) => {
  const s = document.createElement('script');
  s.src = src;
  s.onload = () => resolve();
  s.onerror = () => reject(new Error(`Could not load ${src}`));
  document.head.append(s);
});

async function startEngine(engine: Engine) {
  if (engine === 'google') {
    const { start } = await import('../lib/google/main.js');
    return start();
  }
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = 'vendor/leaflet/leaflet.css';
  document.head.append(css);
  await loadScript('vendor/leaflet/leaflet.js');
  const { start } = await import('../lib/main.js');
  return start();
}

@Component({ tag: 'fh-app' })
export class FhApp {
  @State() engine: Engine = pickEngine();

  componentDidLoad() {
    startEngine(this.engine).catch((e) => {
      const status = document.getElementById('status');
      if (status) status.textContent = e.message;
    });
  }

  render() {
    return [
      <fh-icons />,
      <a class="skip" href="#demo">Skip to the demo</a>,
      <fh-topbar engine={this.engine} />,
      <main id="top">
        <fh-hero />
        <fh-demo engine={this.engine} />
        <fh-pipeline />
        <fh-how />
        <fh-code engine={this.engine} />
        <fh-article />
      </main>,
      <fh-footer engine={this.engine} />,
    ];
  }
}
