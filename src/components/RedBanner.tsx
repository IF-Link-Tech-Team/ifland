"use client";

import { useState, useEffect } from "react";

export default function RedBanner() {
  const [notice, setNotice] = useState<string>("");

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const res = await fetch("/api/system/status");
        const body = await res.json();
        if (body.ok) {
          setNotice(body.data.marqueeNotice || "");
        }
      } catch {
        /* 静默失败 */
      }
    };

    fetchStatus();
    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  if (!notice) return null;

  return (
    <div className="overflow-hidden bg-destructive/90">
      <div className="animate-marquee whitespace-nowrap py-2 text-sm font-medium text-destructive-foreground">
        {notice}
      </div>
    </div>
  );
}
