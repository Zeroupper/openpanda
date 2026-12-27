const kept = new Map<string, string>();

export const Storage = {
  getItemSync: (key: string) => kept.get(key) ?? null,
  setItemSync: (key: string, value: string) => void kept.set(key, value),
};
