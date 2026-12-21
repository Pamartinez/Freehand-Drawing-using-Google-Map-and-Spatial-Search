import { Component, Prop, h } from '@stencil/core';
import { Engine } from './snippets';

@Component({ tag: 'fh-demo' })
export class FhDemo {
  @Prop() engine!: Engine;

  render() {
    const label = `${this.engine === 'google' ? 'Google map' : 'Map'} of Austin. Turn on Draw, then drag to outline an area.`;
    return (
      <section class="demo" id="demo" aria-label="Interactive demo">
        <div class="map-wrap" id="map-wrap">
          <div id="map" role="application" aria-label={label}></div>

          <div class="panel" id="panel">
            <h2 class="panel-title">Draw an area</h2>
            <p class="panel-hint" id="hint">Turn on Draw, then drag across the map.</p>
            <div class="panel-actions" id="actions"></div>
            <p class="panel-status" id="status" role="status" aria-live="polite"></p>
          </div>

          <div class="draw-chip" id="draw-chip" hidden>Draw mode on</div>
          <button class="stop-chip" id="stop" type="button" hidden>Stop demo</button>
          <a class="steps-chip" id="see-steps" href="#pipeline" hidden>
            See what the search did<svg width="16" height="16" aria-hidden="true"><use href="#i-down" /></svg>
          </a>
          <div class="ghost" id="ghost" aria-hidden="true"></div>
        </div>

        <aside class="sheet" id="sheet" data-state="peek" aria-label="Results">
          <button class="sheet-handle" id="sheet-handle" type="button" aria-expanded="false" aria-controls="results-list">
            <span class="grabber" aria-hidden="true"></span>
            <span class="sheet-title" id="results-title">Results</span>
          </button>
          <div class="sheet-body">
            <ul class="results" id="results-list"></ul>
            <p class="empty" id="results-empty">Draw an area and press Apply to list what's inside.</p>
            <p class="via" id="via" hidden></p>
            <p class="credit">
              {this.engine === 'google'
                ? <span>Map data &copy; Google</span>
                : <span>Map data &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors</span>}
            </p>
          </div>
        </aside>
      </section>
    );
  }
}
