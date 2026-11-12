import type { CapacitorConfig } from "@capacitor/cli";

// La dirección real de Krypton se pasa al compilar (variable KRYPTON_URL en GitHub).
const url = process.env.KRYPTON_URL || "https://example.com";

const config: CapacitorConfig = {
  appId: "app.krypton.ecosystem",
  appName: "Krypton",
  webDir: "capacitor-www",
  backgroundColor: "#000000",
  server: { url, cleartext: false, allowNavigation: [new URL(url).host] },
};

export default config;
