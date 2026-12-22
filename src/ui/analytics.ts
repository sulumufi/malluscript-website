import { inject } from '@vercel/analytics';

// Vercel Web Analytics: page views only, no cookies. Runs on the Vercel deployment;
// in `npm run dev` it just logs to the console.
export function initAnalytics(): void {
  inject({
    // Share links carry the whole program in the hash (#code=...), and docs links carry
    // section anchors. Send only the page path, never what someone wrote.
    beforeSend: (event) => ({ ...event, url: event.url.split('#')[0] }),
  });
}
