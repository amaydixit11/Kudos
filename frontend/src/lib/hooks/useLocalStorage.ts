// useLocalStorage.ts
import { useState, useEffect } from "react";
import { storage } from "../utils";

export function useLocalStorage<T>(
  key: string,
  initialValue: T
): [T, (value: T) => void, () => void] {
  const [storedValue, setStoredValue] = useState<T>(() => {
    const item = storage.get<T>(key);
    return item ?? initialValue;
  });

  const setValue = (value: T) => {
    setStoredValue(value);
    storage.set(key, value);
  };

  const removeValue = () => {
    setStoredValue(initialValue);
    storage.remove(key);
  };

  return [storedValue, setValue, removeValue];
}

