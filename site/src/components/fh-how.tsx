import { Component, h } from '@stencil/core';
import { HOW_STEPS } from './how-steps';

@Component({ tag: 'fh-how' })
export class FhHow {
  render() {
    return (
      <section class="band" id="how" aria-labelledby="how-title">
        <h2 id="how-title">How it works</h2>
        <p class="lede">Four small steps turn a wobbly line into a search.</p>
        <ol class="steps">
          {HOW_STEPS.map((step) => (
            <li class="step">
              <div innerHTML={step.svg} />
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </section>
    );
  }
}
