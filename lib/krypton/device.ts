"use client";

/** Base de datos de Krypton en el propio dispositivo (IndexedDB), un perfil por cuenta. */
import { createClient } from "@/lib/supabase/client";
import type { Voice } from "@/lib/krypton/voice";

/** `recordar`: el usuario activó la memoria y aceptó que se guarde en su dispositivo. */
export type Profile = Voice & { uid: string; correo: string; actualizado: number; recordar?: boolean };

const DB = "krypton-cerebro";
const STORE = "perfiles";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: "uid" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = work(tx.objectStore(STORE));
    tx.oncomplete = () => {
      db.close();
      resolve(req.result);
    };
    tx.onerror = tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}

/** Cuenta con sesión abierta en este dispositivo (lectura local, sin red). */
export async function currentAccount() {
  const { data } = await createClient().auth.getSession();
  const u = data.session?.user;
  return u ? { uid: u.id, correo: u.email ?? "" } : null;
}

export const readProfile = (uid: string) => run<Profile | undefined>("readonly", (s) => s.get(uid));
export const deleteProfile = (uid: string) => run("readwrite", (s) => s.delete(uid));
export const allProfiles = () => run<Profile[]>("readonly", (s) => s.getAll());

export async function saveProfile(p: Profile) {
  await run("readwrite", (s) => s.put(p));
  // Pide al navegador que no borre estos datos si le falta espacio.
  await navigator.storage?.persist?.().catch(() => false);
}

/** Preferencias para enviar con un mensaje. Si el dispositivo no permite guardar, no envía nada. */
export async function readVoice(): Promise<Voice | undefined> {
  try {
    const account = await currentAccount();
    const p = account ? await readProfile(account.uid) : undefined;
    return p ? { tonos: p.tonos, instrucciones: p.instrucciones, recuerdos: p.recordar ? p.recuerdos : "" } : undefined;
  } catch {
    return undefined;
  }
}
