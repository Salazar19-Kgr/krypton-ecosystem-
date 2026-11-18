"use client";

import { useEffect } from "react";

/** Aplica la apariencia guardada. Por defecto: Core. */
export default function LookBoot() {
  useEffect(() => {
    let look = "core";
    try {
      if (localStorage.getItem("krypton-look2") === "glass") look = "glass";
    } catch {
      /* sin almacenamiento */
    }
    document.documentElement.setAttribute("data-look", look);
  }, []);
  return null;
}
