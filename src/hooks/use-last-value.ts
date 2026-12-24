import { useState } from "react";

/**
 * 直近の null でない値を返す。
 * ダイアログの閉じるアニメーション中に中身が消えないようにするために使う。
 */
export function useLastValue<T>(value: T | null): T | null {
  const [last, setLast] = useState<T | null>(value);
  if (value !== null && value !== last) {
    setLast(value);
    return value;
  }
  return last;
}
