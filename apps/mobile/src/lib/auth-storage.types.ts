export type AuthStorage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  /** IMP-031: `false` keeps the session in memory only and deletes any persisted copy. */
  setPersistence(enabled: boolean): Promise<void>;
};
