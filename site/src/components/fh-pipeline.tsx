import { Component, h } from '@stencil/core';

@Component({ tag: 'fh-pipeline' })
export class FhPipeline {
  render() {
    return (
      <section class="band band-pipeline" id="pipeline" aria-labelledby="pipeline-title">
        <h2 id="pipeline-title">What the search just did</h2>
        <p class="lede" id="pipeline-summary" aria-live="polite"></p>
        <p class="via-line" id="pipeline-via" hidden></p>
        <ol class="pipeline" id="pipeline-list"></ol>
      </section>
    );
  }
}
