"use client";

import { useEffect, useState } from "react";

async function probeConnection(): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return false;
  }

  try {
    const response = await fetch("/manifest.webmanifest", {
      method: "GET",
      cache: "no-store",
    });
    return response.ok;
  } catch {
    return false;
  }
}

export function ConnectionIndicator() {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const check = async () => {
      const next = await probeConnection();
      if (!cancelled) {
        setOnline(next);
      }
    };

    void check();
    const interval = window.setInterval(() => {
      void check();
    }, 8000);

    const onOnline = () => {
      void check();
    };
    const onOffline = () => {
      setOnline(false);
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  return (
    <p
      className={`inline-flex min-h-12 items-center rounded-md border-2 px-3 text-sm font-black ${
        online
          ? "border-ok bg-ok-bg text-ok"
          : "border-danger bg-danger-bg text-danger"
      }`}
    >
      {online ? "Na żywo" : "Brak połączenia – odśwież"}
    </p>
  );
}
