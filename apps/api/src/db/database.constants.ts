/** Injection token for the raw Kysely instance. Only db/ and auth/ may use it (biome.json). */
export const KYSELY = Symbol('KYSELY');
