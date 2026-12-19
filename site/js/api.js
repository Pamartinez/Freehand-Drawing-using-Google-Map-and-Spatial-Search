import { searchLocal } from './spatial.js';
import { runPipeline, jstsReady } from './pipeline.js';

export class SearchError extends Error {}

let server = false;

// On `dotnet run` the page can reach the C# API. On GitHub Pages it cannot, so search runs here.
export async function detectServer() {
  try {
    const res = await fetch('api/info', { cache: 'no-store' });
    server = res.ok && (res.headers.get('content-type') ?? '').includes('json');
  } catch {
    server = false;
  }
  return server;
}

async function searchOnServer(data) {
  const t0 = performance.now();
  const res = await fetch('api/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const body = await res.json();
  if (!res.ok) throw new SearchError(body.error ?? 'The search failed.');
  const time = Math.round(performance.now() - t0);
  return {
    matches: body.matches,
    via: `on the C# server (${body.engine})`,
    steps: [
      { key: 'send', title: 'Sent to the C# server', value: `${data.geographies.length} points`, text: 'The browser posted the stroke to POST /api/search. The server closes the ring, makes it valid and searches.' },
      { key: 'engine', title: `${body.engine} engine`, value: `${body.matches.length} found`, text: 'The same flow as the article runs in C#: close the ring, make it valid, bounding box, then an intersects check per listing.', time },
    ],
  };
}

function searchInBrowser(data, locations) {
  if (jstsReady()) {
    try {
      const out = runPipeline(data.geographies, locations);
      if (out.error) throw new SearchError(out.error);
      return { matches: out.matches, via: `in your browser with ${out.engine}`, steps: out.steps, totalMs: out.totalMs };
    } catch (e) {
      if (e instanceof SearchError) throw e;
    }
  }
  const { error, matches } = searchLocal(data.geographies, locations);
  if (error) throw new SearchError(error);
  return { matches, via: 'in your browser', steps: [] };
}

export async function search(data, locations) {
  if (server) {
    try {
      return await searchOnServer(data);
    } catch (e) {
      if (e instanceof SearchError) throw e;
      server = false;
    }
  }
  return searchInBrowser(data, locations);
}
