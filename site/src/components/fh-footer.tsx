import { Component, Prop, h } from '@stencil/core';
import { Engine } from './snippets';

const REPO = 'https://github.com/Pamartinez/Freehand-Drawing-using-Google-Map-and-Spatial-Search';

@Component({ tag: 'fh-footer' })
export class FhFooter {
  @Prop() engine?: Engine;

  render() {
    const built = { google: 'Google Maps', leaflet: 'Leaflet and OpenStreetMap' }[this.engine ?? ''] ?? 'Google Maps or Leaflet';
    return (
      <footer class="footer">
        <p>Built with {built}, with a .NET 10 search service behind it. The listings are made up.</p>
        <p><a href="?page=article">Read the write-up</a> · <a href={REPO}>Source on GitHub</a></p>
      </footer>
    );
  }
}
