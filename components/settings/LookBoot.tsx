"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

type Look = "glass" | "core";
const UID = "krypton-look-uid";
const keyOf = (id: string) => "krypton-look2:" + id;

const get = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const put = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* sin almacenamiento */
  }
};
const del = (k: string) => {
  try {
    localStorage.removeItem(k);
  } catch {
    /* sin almacenamiento */
  }
};

function paint(l: Look) {
  document.documentElement.setAttribute("data-look", l);
  window.dispatchEvent(new Event("krypton-look"));
}

/** Aplica la apariencia de la cuenta con sesión abierta. Sin sesión o sin elección propia: Core. */
export default function LookBoot() {
  useEffect(() => {
    del("krypton-look2"); // clave antigua que se compartía entre cuentas
    const hasSession = document.cookie.split(";").some((c) => c.trim().startsWith("sb-"));

    let first: Look = "core";
    if (hasSession) {
      const uid = get(UID);
      if (uid && get(keyOf(uid)) === "glass") first = "glass";
    } else {
      del(UID);
    }
    paint(first);

    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    const sb = createClient();

    const resolve = (user: { id: string; user_metadata?: Record<string, unknown> } | null) => {
      if (!user) {
        del(UID);
        paint("core");
        return;
      }
      const meta = user.user_metadata?.look;
      const cached = get(keyOf(user.id));
      const look: Look = meta === "glass" || meta === "core" ? meta : cached === "glass" ? "glass" : "core";
      put(UID, user.id);
      put(keyOf(user.id), look);
      paint(look);
    };

    let off = false;
    sb.auth
      .getUser()
      .then(({ data }) => {
        if (off) return;
        if (data.user) resolve(data.user);
        else if (!hasSession) resolve(null);
      })
      .catch(() => {});

    const { data: sub } = sb.auth.onAuthStateChange((ev, session) => {
      if (ev === "SIGNED_OUT") resolve(null);
      else if (ev === "USER_UPDATED" && session?.user) resolve(session.user);
      else if (ev === "SIGNED_IN" && session?.user && session.user.id !== get(UID)) resolve(session.user);
    });
    return () => {
      off = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  return null;
}
