// localStorage can throw (private mode, full disk, corrupt JSON). None of that
// should ever take the app down.
export const readText = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

export const writeText = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Nothing useful to do; the in-memory copy still works.
  }
};

export const remove = (key: string) => {
  try {
    localStorage.removeItem(key);
  } catch {
    // Same as above.
  }
};

export const readJson = <T>(key: string): T | null => {
  const raw = readText(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

export const writeJson = (key: string, value: unknown) => writeText(key, JSON.stringify(value));
