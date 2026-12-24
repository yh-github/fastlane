import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import fs from 'fs';
import path from 'path';
import { TitleScreen } from '../src/ui/TitleScreen';

const mockCampaigns = [
  { id: 'qol_improved', name: 'QoL Improved (Recommended)', description: 'QoL campaign' },
];

vi.mock('../src/engine/dataLoader', () => ({
  getAvailableCampaigns: () => mockCampaigns,
  loadAvailableCampaigns: async () => mockCampaigns,
}));

const rootDir = path.resolve(__dirname, '..');

describe('PWA Configuration & Install Flow', () => {
  it('provides a complete web app manifest with existing raster and maskable icons', () => {
    const manifestPath = path.join(rootDir, 'public', 'manifest.json');
    expect(fs.existsSync(manifestPath)).toBe(true);

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    expect(manifest.id).toBe('/');
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
    expect(manifest.display).toBe('fullscreen');
    expect(manifest.display_override).toContain('standalone');

    const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');

    const maskable = manifest.icons.find((i: { purpose?: string }) => i.purpose === 'maskable');
    expect(maskable).toBeDefined();

    for (const icon of manifest.icons) {
      const iconDiskPath = path.join(rootDir, 'public', icon.src.replace(/^\//, ''));
      expect(fs.existsSync(iconDiskPath)).toBe(true);
    }
  });

  it('includes iOS/PWA meta tags and apple-touch-icon in index.html', () => {
    const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
    expect(html).toContain('rel="manifest" href="/manifest.json"');
    expect(html).toContain('rel="apple-touch-icon"');
    expect(html).toContain('name="theme-color"');
    expect(html).toContain('name="apple-mobile-web-app-capable"');
    expect(fs.existsSync(path.join(rootDir, 'public', 'apple-touch-icon.png'))).toBe(true);
  });

  it('provides service worker and Vercel caching config', () => {
    expect(fs.existsSync(path.join(rootDir, 'public', 'sw.js'))).toBe(true);
    const vercelConfig = JSON.parse(fs.readFileSync(path.join(rootDir, 'vercel.json'), 'utf8'));
    expect(vercelConfig.outputDirectory).toBe('dist');
    const swHeaderRule = vercelConfig.headers.find((h: { source: string }) => h.source === '/sw.js');
    expect(swHeaderRule).toBeDefined();

    // Only build output has a new name for each version; images keep theirs, so browsers must check them again
    const cacheRule = (url: string) => vercelConfig.headers
      .filter((h: { source: string }) => new RegExp(`^${h.source}$`).test(url))
      .map((h: { headers: { key: string; value: string }[] }) => h.headers.find(({ key }) => key === 'Cache-Control')?.value);
    expect(cacheRule('/assets/main-AbC123.js')).toEqual([expect.stringContaining('immutable')]);
    expect(cacheRule('/assets/authentic/board.png')).toEqual([expect.not.stringContaining('immutable')]);
    expect(cacheRule('/assets/chars/avatars/char_1.png')).toEqual([expect.not.stringContaining('immutable')]);
    const imageFolders = fs.readdirSync(path.join(rootDir, 'public', 'assets'));
    for (const folder of imageFolders) {
      expect(cacheRule(`/assets/${folder}/x.png`)).toEqual([expect.not.stringContaining('immutable')]);
    }
  });

  it('reveals Install App button on TitleScreen when beforeinstallprompt fires', async () => {
    render(<TitleScreen onStartGame={() => {}} />);
    expect(screen.queryByTestId('btn-install-pwa')).not.toBeInTheDocument();

    const promptMock = vi.fn().mockResolvedValue(undefined);
    const promptEvent = new Event('beforeinstallprompt') as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
    };
    promptEvent.prompt = promptMock;
    promptEvent.userChoice = Promise.resolve({ outcome: 'accepted', platform: 'web' });

    act(() => {
      window.dispatchEvent(promptEvent);
    });

    const installBtn = await screen.findByTestId('btn-install-pwa');
    expect(installBtn).toBeInTheDocument();

    fireEvent.click(installBtn);
    await waitFor(() => {
      expect(promptMock).toHaveBeenCalledTimes(1);
    });
  });

  it('renders build version stamp on TitleScreen and uses network-first navigation in sw.js', () => {
    render(<TitleScreen onStartGame={() => {}} />);
    expect(screen.getByTestId('app-build-stamp')).toHaveTextContent(/Build:/i);

    const swSource = fs.readFileSync(path.join(rootDir, 'public', 'sw.js'), 'utf8');
    expect(swSource).toContain("cache: 'no-store'");
    expect(swSource).toContain("event.data.type === 'SKIP_WAITING'");
    expect(swSource).toContain('if (!self.registration.active)');
    expect(swSource).toContain('__FASTLANE_MEDIA_HASH__');
    expect(swSource).toContain('const MEDIA_CACHE = `fastlane-media-${MEDIA_HASH}`;');

    const viteConfigSource = fs.readFileSync(path.join(rootDir, 'vite.config.ts'), 'utf8');
    expect(viteConfigSource).toContain('__FASTLANE_MEDIA_HASH__');
  });

  it('detects waiting service worker updates and reloads on applyPwaUpdate', async () => {
    const postMessage = vi.fn();
    const updateMock = vi.fn().mockResolvedValue(undefined);
    const reloadMock = vi.fn();
    const listeners: Record<string, Array<() => void>> = {};

    const waitingSw = { postMessage, state: 'installed' } as unknown as ServiceWorker;
    const mockReg = {
      waiting: waitingSw,
      installing: null,
      update: updateMock,
      addEventListener: vi.fn(),
    } as unknown as ServiceWorkerRegistration;

    const origSw = navigator.serviceWorker;
    const origLocation = window.location;

    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        controller: {},
        register: vi.fn().mockResolvedValue(mockReg),
        getRegistration: vi.fn().mockResolvedValue(mockReg),
        addEventListener: (ev: string, cb: () => void) => {
          listeners[ev] = listeners[ev] || [];
          listeners[ev].push(cb);
        },
        ready: Promise.resolve(mockReg),
      },
    });
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...origLocation, reload: reloadMock },
    });

    try {
      const { checkForPwaUpdate, applyPwaUpdate, subscribeToPwaUpdates } = await import(
        '../src/pwa/registerServiceWorker'
      );

      let hasUpdate = false;
      const unsub = subscribeToPwaUpdates((val) => {
        hasUpdate = val;
      });

      const found = await checkForPwaUpdate(true);
      expect(found).toBe(true);
      expect(hasUpdate).toBe(true);
      expect(updateMock).toHaveBeenCalledTimes(1);

      const applied = applyPwaUpdate();
      expect(applied).toBe(true);
      expect(postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });

      listeners['controllerchange']?.forEach((cb) => cb());
      expect(reloadMock).toHaveBeenCalledTimes(1);
      unsub();
    } finally {
      Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: origSw });
      Object.defineProperty(window, 'location', { configurable: true, value: origLocation });
    }
  });

  it('answers requests for missing campaign files while offline, so inherited editions still load', async () => {
    const source = fs.readFileSync(path.join(rootDir, 'public', 'sw.js'), 'utf8');
    const listeners: Record<string, (event: unknown) => void> = {};
    const cache = { match: async () => undefined, put: async () => {}, keys: async () => [] };
    const worker = { addEventListener: (type: string, listener: (event: unknown) => void) => { listeners[type] = listener; }, location: { origin: 'http://game' } };
    const offline = async () => { throw new TypeError('Failed to fetch'); };
    new Function('self', 'caches', 'fetch', source)(worker, { open: async () => cache, match: async () => undefined }, offline);

    const request = (url: string) => new Promise<Response>((resolve) => {
      listeners.fetch({ request: { method: 'GET', mode: 'cors', url: `http://game${url}` }, respondWith: resolve });
    });
    expect((await request('/campaigns/qol_improved/items.json')).status).toBe(404);
    await expect(request('/campaigns/campaigns.json')).rejects.toThrow('Failed to fetch');
  });
});
