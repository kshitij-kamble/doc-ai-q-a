import type { TestProject } from 'vitest/node';
import { createTestDatabase, dropTestDatabase, type TestDatabase } from './database.js';

declare module 'vitest' {
  export interface ProvidedContext {
    testDatabase: TestDatabase;
  }
}

/** One migrated database shared by the e2e files; each test uses fresh users. */
export default async function setup(project: TestProject) {
  const db = await createTestDatabase();
  project.provide('testDatabase', db);
  return () => dropTestDatabase(db);
}
