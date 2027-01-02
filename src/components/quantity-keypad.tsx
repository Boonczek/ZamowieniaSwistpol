"use client";

import { useState } from "react";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "⌫"] as const;

export function QuantityKeypad({
  title,
  initialValue,
  onCancel,
  onConfirm,
}: {
  title: string;
  initialValue: number;
  onCancel: () => void;
  onConfirm: (value: number) => void;
}) {
  const [digits, setDigits] = useState(String(Math.max(0, Math.trunc(initialValue))));

  const press = (key: (typeof KEYS)[number]) => {
    if (key === "C") {
      setDigits("0");
      return;
    }
    if (key === "⌫") {
      setDigits((current) => (current.length <= 1 ? "0" : current.slice(0, -1)));
      return;
    }
    setDigits((current) => {
      const next = current === "0" ? key : `${current}${key}`;
      return next.slice(0, 6);
    });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-3 sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="keypad-title"
        className="w-full max-w-md rounded-lg border-2 border-line bg-surface p-4 shadow-[6px_6px_0_0_#111111]"
      >
        <h2 id="keypad-title" className="text-2xl font-black">
          {title}
        </h2>
        <p className="mt-3 rounded-md border-2 border-line bg-background px-4 py-4 text-center text-4xl font-black">
          {digits}
        </p>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {KEYS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => press(key)}
              className="min-h-14 rounded-md border-2 border-line bg-background text-2xl font-black"
            >
              {key}
            </button>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-12 rounded-md border-2 border-line bg-surface text-lg font-bold"
          >
            Anuluj
          </button>
          <button
            type="button"
            onClick={() => onConfirm(Number(digits))}
            className="min-h-12 rounded-md border-2 border-line bg-accent text-lg font-black text-accent-ink"
          >
            Zapisz stan
          </button>
        </div>
      </div>
    </div>
  );
}
