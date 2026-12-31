import { defineCheck } from './registry';

// Run after a panel conversation. Neither activity counters nor a store-rating record should appear.
defineCheck({
  name: 'analytics',
  title: 'No telemetry',
  description: 'Checks local storage and the fixture request log after use.',
  async run() {
    const keys = Object.keys(await chrome.storage.local.get(null)).filter(k => /^nb\.(analytics|rating)\b/.test(k));
    const events = await (await fetch('http://localhost:8787/__posthog/events')).json();
    if (keys.length || events.length) throw new Error('Unexpected tracking data');
    return { keys, requests: events.length };
  },
});
