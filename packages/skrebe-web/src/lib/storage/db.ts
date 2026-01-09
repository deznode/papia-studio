import Dexie, { type Table } from 'dexie';
import type { DocumentBundle } from '@papia-asr/text-core';

export interface BundleRecord extends DocumentBundle {}

export class BundleDatabase extends Dexie {
  bundles!: Table<BundleRecord, string>;

  constructor() {
    super('skrebe');

    this.version(1).stores({
      // Index by meta.id (primary key) and meta.updatedAt for sorting
      bundles: 'meta.id, meta.updatedAt',
    });
  }
}

// Singleton instance
export const db = new BundleDatabase();
