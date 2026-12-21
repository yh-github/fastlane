// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const createdApps: any[] = [];
const createdGraphics: any[] = [];
let initImpl: (() => Promise<void>) | null = null;

vi.mock('pixi.js', () => {
  class Graphics {
    x = 0;
    y = 0;
    alpha = 1;
    visible = true;
    destroyed = false;
    scale = { set: vi.fn() };
    clear() {}
    rect() {}
    drawRect() {}
    drawPolygon() {}
    circle() {}
    fill() {}
    setStrokeStyle() {}
    stroke() {}
    addChild() {}
    on() {}
    moveTo() {}
    lineTo() {}
    destroy() {
      this.destroyed = true;
    }
    constructor() {
      createdGraphics.push(this);
    }
  }
  class Container {
    x = 0;
    y = 0;
    destroyed = false;
    children: any[] = [];
    scale = { set: vi.fn() };
    addChild(child: any) {
      this.children.push(child);
    }
  }
  class Application {
    stage = new Container();
    canvas = document.createElement('canvas');
    renderer = { resize: vi.fn() };
    destroy = vi.fn();
    init = vi.fn(async () => {
      if (initImpl) await initImpl();
    });
    constructor() {
      createdApps.push(this);
    }
  }
  class Text {
    anchor = { set: vi.fn() };
    x = 0;
    y = 0;
    text = '';
    style: any = {};
    constructor(opts?: any) {
      if (opts?.text) this.text = opts.text;
      if (opts?.style) this.style = opts.style;
    }
  }
  class Sprite {
    x = 0;
    y = 0;
    width = 0;
    height = 0;
    visible = true;
    destroyed = false;
    scale = { set: vi.fn() };
    anchor = { set: vi.fn() };
    texture = { source: { scaleMode: 'nearest' } };
    constructor(tex?: any) {
      if (tex) this.texture = tex;
    }
    static from = vi.fn(() => new Sprite());
  }
  const Assets = {
    load: vi.fn().mockResolvedValue({ source: {} }),
    get: vi.fn().mockReturnValue({ source: {} }),
  };
  return { Graphics, Container, Application, Text, Sprite, Assets };
});

import { initMapRenderer, updatePlayers, animatePlayerPath, pulsePlayer } from './mapRenderer';

describe('mapRenderer', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    createdApps.length = 0;
    createdGraphics.length = 0;
    initImpl = null;
    container = document.createElement('div');
    Object.defineProperty(container, 'clientWidth', { value: 800, configurable: true });
    Object.defineProperty(container, 'clientHeight', { value: 600, configurable: true });
    document.body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
    vi.restoreAllMocks();
  });

  const baseMapData = {
    width: 800,
    height: 600,
    nodes: [
      { id: 'n1', x: 100, y: 200, connections: ['n2'] },
      { id: 'n2', x: 400, y: 200, connections: ['n1'] },
    ],
    edges: [{ from: 'n1', to: 'n2', waypoints: 5 }],
  };

  it('destroys stale app instance when a newer initMapRenderer supersedes an in-flight init', async () => {
    const resolvers: Array<() => void> = [];
    initImpl = () =>
      new Promise<void>((resolve) => {
        resolvers.push(resolve);
      });

    const p1 = initMapRenderer({
      container,
      mapData: baseMapData as any,
      buildings: [],
      assetBasePath: '',
      onNodeClick: vi.fn(),
    });
    const p2 = initMapRenderer({
      container,
      mapData: baseMapData as any,
      buildings: [],
      assetBasePath: '',
      onNodeClick: vi.fn(),
    });

    expect(createdApps).toHaveLength(2);
    const [app1, app2] = createdApps;

    // Resolve the second (newer) init first, then the first (stale) init
    resolvers[1]();
    const cleanup2 = await p2;
    resolvers[0]();
    const cleanup1 = await p1;

    expect(app1.destroy).toHaveBeenCalledTimes(1);
    expect(app2.destroy).not.toHaveBeenCalled();
    // Stale app's canvas should not be left mounted in container
    expect(container.contains(app1.canvas)).toBe(false);
    expect(container.contains(app2.canvas)).toBe(true);

    // Calling stale cleanup must NOT destroy the active app2
    cleanup1();
    expect(app2.destroy).not.toHaveBeenCalled();

    cleanup2();
    expect(app2.destroy).toHaveBeenCalledTimes(1);
  });

  it('cancels in-flight requestAnimationFrame animations when cleanup runs', async () => {
    const rafCallbacks = new Map<number, FrameRequestCallback>();
    let nextRafId = 1;
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      const id = nextRafId++;
      rafCallbacks.set(id, cb);
      return id;
    });
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      rafCallbacks.delete(id);
    });

    const cleanup = await initMapRenderer({
      container,
      mapData: baseMapData as any,
      buildings: [],
      assetBasePath: '',
      onNodeClick: vi.fn(),
    });

    updatePlayers([
      { index: 0, isActive: true, position: { nodeId: 'n1', x: 100, y: 200 } },
    ]);

    const movePromise = animatePlayerPath([{ nodeId: 'n2', x: 400, y: 200 }], 0, 300);
    const pulsePromise = pulsePlayer(0);

    expect(rafSpy).toHaveBeenCalledTimes(2);
    expect(rafCallbacks.size).toBe(2);

    // Grab the scheduled callbacks before cleanup cancels them
    const pendingCallbacks = Array.from(rafCallbacks.values());

    // Cleanup invokes cancelAllAnimations(), cancelling both rAF IDs and bumping animGeneration
    cleanup();
    expect(cancelSpy).toHaveBeenCalledTimes(2);
    expect(rafCallbacks.size).toBe(0);

    // Even if a stale frame callback fires afterwards, generation mismatch resolves cleanly without re-scheduling
    pendingCallbacks.forEach((cb) => cb(performance.now() + 50));
    await Promise.all([movePromise, pulsePromise]);
    expect(rafSpy).toHaveBeenCalledTimes(2);
  });

  it('offsets overlapping player tokens on the same node in generated mode', async () => {
    const cleanup = await initMapRenderer({
      container,
      mapData: baseMapData as any,
      buildings: [],
      assetBasePath: '',
      onNodeClick: vi.fn(),
      guiStyle: 'generated',
    });

    const countBefore = createdGraphics.length;

    updatePlayers([
      { index: 0, isActive: true, position: { nodeId: 'n1', x: 100, y: 200 } },
      { index: 1, isActive: false, position: { nodeId: 'n1', x: 100, y: 200 } },
    ]);

    const tokens = createdGraphics.slice(countBefore);
    expect(tokens).toHaveLength(2);

    // For 2 players on the same node in generated mode: offsetAmt = 6
    // p0: (0 - 1) * 6 = -6 => (94, 194)
    // p1: (1 - 1) * 6 =  0 => (100, 200)
    expect(tokens[0].x).toBe(94);
    expect(tokens[0].y).toBe(194);
    expect(tokens[1].x).toBe(100);
    expect(tokens[1].y).toBe(200);
    expect(tokens[0].x).not.toBe(tokens[1].x);

    // Moving player 1 to a different node removes the overlap offset
    updatePlayers([
      { index: 0, isActive: true, position: { nodeId: 'n1', x: 100, y: 200 } },
      { index: 1, isActive: false, position: { nodeId: 'n2', x: 400, y: 200 } },
    ]);

    expect(tokens[0].x).toBe(100);
    expect(tokens[0].y).toBe(200);
    expect(tokens[1].x).toBe(400);
    expect(tokens[1].y).toBe(200);

    cleanup();
  });
});
