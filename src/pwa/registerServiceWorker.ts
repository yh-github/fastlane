type UpdateListener = (hasUpdate: boolean) => void;

const UPDATE_CHECK_COOLDOWN_MS = 60_000;

let activeRegistration: ServiceWorkerRegistration | null = null;
let waitingWorker: ServiceWorker | null = null;
let lastUpdateCheckAt = 0;
let listenersRegistered = false;
let isReloading = false;
const updateListeners = new Set<UpdateListener>();

function isInstalledDisplayMode(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof window.matchMedia === 'function') {
    if (
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.matchMedia('(display-mode: standalone)').matches
    ) {
      return true;
    }
  }
  return Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
}

function setWaitingWorker(worker: ServiceWorker | null): void {
  waitingWorker = worker;
  const hasUpdate = Boolean(worker);
  updateListeners.forEach((listener) => listener(hasUpdate));
}

function trackInstallingWorker(worker: ServiceWorker | null): void {
  if (!worker) return;
  worker.addEventListener('statechange', () => {
    if (worker.state === 'installed' && navigator.serviceWorker.controller) {
      setWaitingWorker(activeRegistration?.waiting ?? worker);
    }
  });
}

function attachRegistrationListeners(registration: ServiceWorkerRegistration): void {
  activeRegistration = registration;

  if (registration.waiting && navigator.serviceWorker.controller) {
    setWaitingWorker(registration.waiting);
  }

  if (registration.installing) {
    trackInstallingWorker(registration.installing);
  }

  registration.addEventListener('updatefound', () => {
    trackInstallingWorker(registration.installing);
  });
}

function attachLifecycleUpdateChecks(): void {
  if (listenersRegistered || typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  listenersRegistered = true;

  const triggerThrottledCheck = () => {
    if (document.visibilityState === 'visible') {
      void checkForPwaUpdate(false);
    }
  };

  document.addEventListener('visibilitychange', triggerThrottledCheck);
  window.addEventListener('focus', () => {
    void checkForPwaUpdate(false);
  });
}

export function hasPendingPwaUpdate(): boolean {
  return Boolean(waitingWorker || activeRegistration?.waiting);
}

export function subscribeToPwaUpdates(listener: UpdateListener): () => void {
  updateListeners.add(listener);
  listener(hasPendingPwaUpdate());
  return () => {
    updateListeners.delete(listener);
  };
}

export async function checkForPwaUpdate(force = false): Promise<boolean> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return false;

  const now = Date.now();
  if (!force && now - lastUpdateCheckAt < UPDATE_CHECK_COOLDOWN_MS) {
    return hasPendingPwaUpdate();
  }
  lastUpdateCheckAt = now;

  try {
    const registration = activeRegistration ?? (await navigator.serviceWorker.getRegistration('/'));
    if (!registration) return false;
    activeRegistration = registration;
    await registration.update();
    if (registration.waiting && navigator.serviceWorker.controller) {
      setWaitingWorker(registration.waiting);
    }
    return hasPendingPwaUpdate();
  } catch {
    return hasPendingPwaUpdate();
  }
}

export function applyPwaUpdate(): boolean {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return false;

  const target = waitingWorker ?? activeRegistration?.waiting ?? null;
  if (!target) return false;

  navigator.serviceWorker.addEventListener(
    'controllerchange',
    () => {
      if (isReloading) return;
      isReloading = true;
      window.location.reload();
    },
    { once: true }
  );

  target.postMessage({ type: 'SKIP_WAITING' });
  return true;
}

export function requestMediaCacheWarmup(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  const sendWarmup = async () => {
    try {
      const registration = await navigator.serviceWorker.ready;
      registration.active?.postMessage({ type: 'WARM_MEDIA_CACHE' });
    } catch {
      // Ignore if SW is unavailable
    }
  };

  if ('requestIdleCallback' in window) {
    (window as Window & { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void })
      .requestIdleCallback(() => {
        void sendWarmup();
      }, { timeout: 5000 });
  } else {
    globalThis.setTimeout(() => {
      void sendWarmup();
    }, 3000);
  }
}

export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  attachLifecycleUpdateChecks();

  const register = async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      attachRegistrationListeners(registration);
      lastUpdateCheckAt = Date.now();
      if (isInstalledDisplayMode()) {
        requestMediaCacheWarmup();
      }
    } catch (error) {
      console.warn('[PWA] Service worker registration failed:', error);
    }
  };

  if (document.readyState === 'complete') {
    void register();
  } else {
    window.addEventListener('load', () => {
      void register();
    }, { once: true });
  }

  window.addEventListener('appinstalled', () => {
    requestMediaCacheWarmup();
  });
}
