import { Component, Prop, h } from '@stencil/core';
import { Engine, SHARED_SNIPPETS, Snippet, drawingSnippet } from './snippets';

@Component({ tag: 'fh-code' })
export class FhCode {
  @Prop() engine!: Engine;

  render() {
    const snippets: Snippet[] = [drawingSnippet(this.engine), ...SHARED_SNIPPETS];
    return (
      <section class="band band-alt" id="code" aria-labelledby="code-title">
        <h2 id="code-title">The code</h2>
        <p class="lede">The browser draws the shape. A C# service, or the same logic in JavaScript, does the search.</p>
        <div class="snippets">
          {snippets.map((s, i) => (
            <details open={i === 0}>
              <summary><span>{s.title}</span><span class="lang">{s.lang}</span></summary>
              <p class="note">{s.note}</p>
              <pre><code>{s.code}</code></pre>
            </details>
          ))}
        </div>
      </section>
    );
  }
}
