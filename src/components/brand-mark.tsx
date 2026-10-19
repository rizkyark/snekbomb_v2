"use client";

import { useState } from "react";

export function BrandMark() {
  const [hasLogo, setHasLogo] = useState(true);
  return hasLogo
    ? <img src="/images/logo/logo.jpeg" alt="" onError={() => setHasLogo(false)} className="h-10 w-10 rounded-full object-cover"/>
    : <span className="grid h-10 w-10 place-items-center rounded-full bg-bomb text-xl shadow-sm" aria-hidden="true">🧁</span>;
}
