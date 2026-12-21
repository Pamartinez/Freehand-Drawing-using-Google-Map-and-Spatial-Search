import { Config } from '@stencil/core';

export const config: Config = {
  namespace: 'freehand',
  globalStyle: 'src/global/app.css',
  outputTargets: [
    {
      type: 'www',
      serviceWorker: null,
      copy: [
        { src: '../data', dest: 'data' },
        { src: '../vendor', dest: 'vendor' },
      ],
    },
  ],
};
