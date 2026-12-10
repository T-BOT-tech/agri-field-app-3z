import { describe, expect, it, vi } from 'vitest';
import { seedDemoData } from './demo-data';

function createDatabase(initial = []) {
  const farmers = [...initial];
  const insert = vi.fn(async (farmer) => { farmers.push(farmer); });
  const query = vi.fn((table) => {
    if (table !== 'farmers') throw new Error(`unexpected_table:${table}`);
    return { find: async () => [...farmers], insert };
  });
  return { db: { query }, farmers, insert };
}

describe('demo sample data', () => {
  it('seeds all three sample farmers into a fresh local database', async () => {
    const state = createDatabase();
    const result = await seedDemoData(state.db);

    expect(result).toMatchObject({ seeded: true, count: 3, inserted: 3 });
    expect(state.farmers.map((farmer) => farmer.farmer_id)).toEqual([
      'demo-farmer-001', 'demo-farmer-002', 'demo-farmer-003',
    ]);
    expect(state.insert).toHaveBeenCalledTimes(3);
    expect(state.farmers.every((farmer) => farmer.sync_status === 'PENDING')).toBe(true);
  });

  it('resumes a partially completed seed without duplicating existing farmers', async () => {
    const state = createDatabase([{ farmer_id: 'demo-farmer-001' }]);
    const result = await seedDemoData(state.db);

    expect(result).toMatchObject({ seeded: true, count: 3, inserted: 2 });
    expect(state.farmers.map((farmer) => farmer.farmer_id)).toEqual([
      'demo-farmer-001', 'demo-farmer-002', 'demo-farmer-003',
    ]);
    expect(state.insert).toHaveBeenCalledTimes(2);
  });

  it('is idempotent when all sample farmers already exist', async () => {
    const state = createDatabase([
      { farmer_id: 'demo-farmer-001' },
      { farmer_id: 'demo-farmer-002' },
      { farmer_id: 'demo-farmer-003' },
    ]);
    const result = await seedDemoData(state.db);

    expect(result).toMatchObject({ seeded: false, count: 3, inserted: 0 });
    expect(state.insert).not.toHaveBeenCalled();
  });
  it('recovers on a later attempt after a sample insert fails partway through', async () => {
    const farmers = [];
    let failOnce = true;
    const insert = vi.fn(async (farmer) => {
      if (failOnce && farmer.farmer_id === 'demo-farmer-002') {
        failOnce = false;
        throw new Error('simulated_insert_failure');
      }
      farmers.push(farmer);
    });
    const db = {
      query: () => ({ find: async () => [...farmers], insert }),
    };

    await expect(seedDemoData(db)).rejects.toThrow('simulated_insert_failure');
    expect(farmers.map((farmer) => farmer.farmer_id)).toEqual(['demo-farmer-001']);

    const retry = await seedDemoData(db);
    expect(retry).toMatchObject({ seeded: true, count: 3, inserted: 2 });
    expect(farmers.map((farmer) => farmer.farmer_id)).toEqual([
      'demo-farmer-001', 'demo-farmer-002', 'demo-farmer-003',
    ]);
  });

});
