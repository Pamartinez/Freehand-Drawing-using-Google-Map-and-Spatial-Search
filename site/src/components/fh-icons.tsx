import { Component, h } from '@stencil/core';
import { SPRITE } from './icons-sprite';

@Component({ tag: 'fh-icons' })
export class FhIcons {
  render() {
    return <div innerHTML={SPRITE} />;
  }
}
