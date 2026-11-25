import { MemoryCacheStore } from './memory-cache.store';

describe('MemoryCacheStore', () => {
  let store: MemoryCacheStore;

  beforeEach(() => {
    store = new MemoryCacheStore();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('set/get/del 基本读写', async () => {
    await store.set('k', 'v');
    expect(await store.get('k')).toBe('v');
    await store.del('k');
    expect(await store.get('k')).toBeNull();
  });

  it('带 TTL 的键到期后不可见', async () => {
    jest.useFakeTimers({ now: 1_700_000_000_000 });
    await store.set('k', 'v', 2);
    expect(await store.exists('k')).toBe(true);

    jest.advanceTimersByTime(2100);
    expect(await store.exists('k')).toBe(false);
    expect(await store.ttl('k')).toBe(-2);
  });

  it('incr 原子自增并刷新 TTL（登录失败计数）', async () => {
    expect(await store.incr('fail', 900)).toBe(1);
    expect(await store.incr('fail', 900)).toBe(2);
    expect(await store.incr('fail', 900)).toBe(3);
    expect(await store.ttl('fail')).toBeGreaterThan(0);
  });
});
