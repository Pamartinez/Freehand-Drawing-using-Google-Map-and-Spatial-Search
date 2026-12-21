import { Component, h } from '@stencil/core';
import { HERO_DOTS } from './hero-dots';

const LOOP = 'M70 180L62 120L92 70L150 48L214 58L262 96L276 150L244 202L186 224L124 220L86 204Z';
const ROADS = ['M0 70 L380 54', 'M0 168 L380 190', 'M96 0 L118 280', 'M250 0 L232 280'];
const FACTS = ['200 sample listings', 'Google Maps or Leaflet', 'Same flow as the C# code'];

@Component({ tag: 'fh-hero' })
export class FhHero {
  render() {
    return (
      <div class="hero-bg">
        <section class="hero">
          <div class="hero-copy">
            <p class="eyebrow">Freehand spatial search</p>
            <h1>Draw around an area.<br />See what's inside.</h1>
            <p class="hero-text">Sketch a loop on the map with a mouse or a finger. Only the places that fall inside your shape come back, and every stage of the search is laid out for you to read. The listings are made-up sample data around Austin, Texas.</p>
            <div class="hero-actions">
              <button class="btn btn-primary" id="watch" type="button">
                <svg width="18" height="18" aria-hidden="true"><use href="#i-play" /></svg>
                <span>Watch it draw</span>
              </button>
              <a class="btn btn-ghost" id="try" href="#demo">Try it yourself</a>
            </div>
            <ul class="facts">{FACTS.map((f) => <li>{f}</li>)}</ul>
          </div>
          <div class="hero-art" aria-hidden="true">
            <svg viewBox="0 0 380 280" focusable="false">
              <rect class="h-bg" width="380" height="280" rx="22" />
              {ROADS.map((d) => <path d={d} class="h-road" />)}
              <path class="h-fill" d={LOOP} />
              {HERO_DOTS.map(([hit, k, x, y]) => (
                <circle class={hit ? 'h-hit' : 'h-dot'} style={{ '--k': String(k) }} cx={x} cy={y} r={hit ? 5 : 3.6} />
              ))}
              <path class="h-loop" pathLength="1" d={LOOP} />
            </svg>
          </div>
        </section>
      </div>
    );
  }
}
