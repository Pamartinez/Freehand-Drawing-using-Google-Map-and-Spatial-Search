import { searchLocal } from './spatial.js';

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

export async function search(data, locations) {
  if (server) {
    try {
      const res = await fetch('api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const body = await res.json();
      if (!res.ok) throw new SearchError(body.error ?? 'The search failed.');
      return { matches: body.matches, via: `on the C# server (${body.engine})` };
    } catch (e) {
      if (e instanceof SearchError) throw e;
      server = false;
    }
  }
  const { error, matches } = searchLocal(data.geographies, locations);
  if (error) throw new SearchError(error);
  return { matches, via: 'in your browser' };
}
