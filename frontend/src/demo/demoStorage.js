import { createInitialDemoDb } from './demoSeedData';

const DB_STORAGE_KEY = 'stockpilot_demo_db_v1';

let memoryFallbackDb = null;

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function loadDemoDb() {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.products) && Array.isArray(parsed.sales)) {
        return parsed;
      }
    }
  } catch {
    // Corrupted JSON or blocked storage; fall through to re-seed
  }

  const seeded = createInitialDemoDb();
  saveDemoDb(seeded);
  return seeded;
}

export function saveDemoDb(db) {
  try {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  } catch {
    memoryFallbackDb = clone(db);
  }
  return db;
}

export function getDemoDb() {
  if (memoryFallbackDb) {
    try {
      const raw = localStorage.getItem(DB_STORAGE_KEY);
      if (raw) {
        memoryFallbackDb = null;
        return JSON.parse(raw);
      }
    } catch {
      return memoryFallbackDb;
    }
  }
  return loadDemoDb();
}

export function resetDemoDb() {
  memoryFallbackDb = null;
  const fresh = createInitialDemoDb();
  saveDemoDb(fresh);
  return fresh;
}

export function nextId(list) {
  if (!Array.isArray(list) || list.length === 0) return 1;
  return list.reduce((max, item) => Math.max(max, Number(item?.id) || 0), 0) + 1;
}
