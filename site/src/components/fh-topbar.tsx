import { Component, Prop, h } from '@stencil/core';
import { Engine } from './snippets';

const REPO = 'https://github.com/Pamartinez/Freehand-Drawing-using-Google-Map-and-Spatial-Search';

@Component({ tag: 'fh-topbar' })
export class FhTopbar {
  @Prop() engine?: Engine;
  @Prop() page?: 'article';

  render() {
    const home = this.page === 'article' ? './' : '';
    const other = this.engine === 'google' ? 'leaflet' : 'google';
    return (
      <header class="topbar">
        <a class="brand" href={this.page === 'article' ? './' : '#top'} aria-label="Freehand Search, top of page">
          <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <rect width="32" height="32" rx="8" fill="var(--primary)" />
            <path d="M7 20c3-9 6-11 9-8s3 7 9-1" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" />
          </svg>
          <span>Freehand Search</span>
        </a>
        <nav aria-label="Sections">
          <a href={`${home}#demo`}>Demo</a>
          <a href={`${home}#how`}>How it works</a>
          <a href={`${home}#code`}>Code</a>
          <a href="?page=article" aria-current={this.page === 'article' ? 'page' : undefined}>Article</a>
          <a href={REPO}>GitHub</a>
          {this.engine && <a href={`?map=${other}`}>{other === 'google' ? 'Google Maps' : 'Leaflet'}</a>}
        </nav>
        <button class="icon-btn" id="theme-toggle" type="button" aria-label="Switch to dark mode">
          <svg width="20" height="20" aria-hidden="true"><use href="#i-moon" /></svg>
        </button>
      </header>
    );
  }
}
