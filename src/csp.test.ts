// @vitest-environment node
import { expect, it } from 'vitest';
import html from '../index.html?raw';
import vercel from '../vercel.json?raw';

// The live site blocks an inline script whose hash is not in the security policy.
it('vercel.json allows every inline script in index.html', async () => {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  expect(scripts.length).toBeGreaterThan(0);
  for (const script of scripts) {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(script));
    expect(vercel).toContain(`'sha256-${btoa(String.fromCharCode(...new Uint8Array(hash)))}'`);
  }
});
