"use client";

import { useEffect, useRef, useState } from "react";
import { playIntro, type IntroControl } from "./intro";

export default function IntroAnimation() {
  const [show, setShow] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const control = useRef<IntroControl | null>(null);

  useEffect(() => {
    if (!document.documentElement.hasAttribute("data-krypton-intro")) return;
    try {
      sessionStorage.setItem("krypton-intro", "1");
    } catch {}
    setShow(true);
  }, []);

  useEffect(() => {
    if (!show || !canvas.current) return;
    const root = document.documentElement;
    try {
      control.current = playIntro(canvas.current, () => setShow(false), { cine: !(window.matchMedia("(display-mode: standalone),(display-mode: fullscreen)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true) });
    } catch {
      setShow(false);
    }
    root.removeAttribute("data-krypton-intro");
    // tope de seguridad: la intro nunca puede dejar la app bloqueada
    const guard = setTimeout(() => setShow(false), 8500);
    return () => {
      clearTimeout(guard);
      control.current?.stop();
      control.current = null;
      root.removeAttribute("data-krypton-intro");
    };
  }, [show]);

  if (!show) return null;
  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      onClick={() => control.current?.skip()}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2147483000,
        background: "#000",
        visibility: "visible",
        touchAction: "none",
      }}
    />
  );
}
