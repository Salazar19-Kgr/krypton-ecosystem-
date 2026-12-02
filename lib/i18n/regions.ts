export type Lang = "es" | "en" | "pt" | "it" | "fr";
export type Country = { code: string; name: string; region: "latam" | "namerica" | "europe"; lang: Lang };

export const LANGS: { id: Lang; name: string; native: string }[] = [
  { id: "es", name: "Español", native: "Español" },
  { id: "en", name: "Inglés", native: "English" },
  { id: "pt", name: "Portugués", native: "Português" },
  { id: "it", name: "Italiano", native: "Italiano" },
  { id: "fr", name: "Francés", native: "Français" },
];

export const LANG_NAME_ES: Record<Lang, string> = {
  es: "español",
  en: "inglés",
  pt: "portugués",
  it: "italiano",
  fr: "francés",
};

const LATAM: [string, string, Lang][] = [
  ["AR", "Argentina", "es"], ["BO", "Bolivia", "es"], ["BR", "Brasil", "pt"], ["CL", "Chile", "es"],
  ["CO", "Colombia", "es"], ["CR", "Costa Rica", "es"], ["CU", "Cuba", "es"], ["DO", "República Dominicana", "es"],
  ["EC", "Ecuador", "es"], ["SV", "El Salvador", "es"], ["GT", "Guatemala", "es"], ["HT", "Haití", "fr"],
  ["HN", "Honduras", "es"], ["MX", "México", "es"], ["NI", "Nicaragua", "es"], ["PA", "Panamá", "es"],
  ["PY", "Paraguay", "es"], ["PE", "Perú", "es"], ["PR", "Puerto Rico", "es"], ["UY", "Uruguay", "es"],
  ["VE", "Venezuela", "es"], ["GY", "Guyana", "en"], ["SR", "Surinam", "en"],
];

const EUROPE: [string, string, Lang][] = [
  ["DE", "Alemania", "en"], ["AT", "Austria", "en"], ["BE", "Bélgica", "fr"], ["BG", "Bulgaria", "en"],
  ["HR", "Croacia", "en"], ["CY", "Chipre", "en"], ["DK", "Dinamarca", "en"], ["SK", "Eslovaquia", "en"],
  ["SI", "Eslovenia", "en"], ["ES", "España", "es"], ["EE", "Estonia", "en"], ["FI", "Finlandia", "en"],
  ["FR", "Francia", "fr"], ["GR", "Grecia", "en"], ["HU", "Hungría", "en"], ["IE", "Irlanda", "en"],
  ["IS", "Islandia", "en"], ["IT", "Italia", "it"], ["LV", "Letonia", "en"], ["LT", "Lituania", "en"],
  ["LU", "Luxemburgo", "fr"], ["MT", "Malta", "en"], ["NO", "Noruega", "en"], ["NL", "Países Bajos", "en"],
  ["PL", "Polonia", "en"], ["PT", "Portugal", "pt"], ["GB", "Reino Unido", "en"], ["CZ", "Chequia", "en"],
  ["RO", "Rumanía", "en"], ["SE", "Suecia", "en"], ["CH", "Suiza", "fr"],
];

const NAMERICA: [string, string, Lang][] = [
  ["CA", "Canadá", "en"], ["US", "Estados Unidos", "en"], ["AG", "Antigua y Barbuda", "en"], ["BS", "Bahamas", "en"],
  ["BB", "Barbados", "en"], ["BZ", "Belice", "en"], ["DM", "Dominica", "en"], ["GD", "Granada", "en"],
  ["JM", "Jamaica", "en"], ["KN", "San Cristóbal y Nieves", "en"], ["VC", "San Vicente y las Granadinas", "en"],
  ["LC", "Santa Lucía", "en"], ["TT", "Trinidad y Tobago", "en"],
];

const mk = (rows: [string, string, Lang][], region: Country["region"]): Country[] =>
  rows.map(([code, name, lang]) => ({ code, name, region, lang })).sort((a, b) => a.name.localeCompare(b.name, "es"));

export const COUNTRIES: Country[] = [...mk(LATAM, "latam"), ...mk(NAMERICA, "namerica"), ...mk(EUROPE, "europe")];
export const OTHER_COUNTRY = "XX";

export const countryByCode = (code?: string) => COUNTRIES.find((c) => c.code === code);
export const defaultLang = (code?: string): Lang => countryByCode(code)?.lang ?? "es";

/** Bloque para el cerebro de Krypton: idioma y país de la persona. */
export function regionPrompt(meta: Record<string, unknown> | undefined | null): string {
  const m = (meta ?? {}) as { country?: string; language?: string };
  const country = countryByCode(m.country);
  const lang = (m.language && m.language in LANG_NAME_ES ? (m.language as Lang) : undefined) ?? (country ? country.lang : undefined);
  if (!lang && !country) return "";
  let t = "\n\n[IDIOMA Y PAÍS DE LA PERSONA]";
  if (lang) {
    t += ` Idioma elegido: ${LANG_NAME_ES[lang]}. Responde siempre en ese idioma, aunque la pregunta llegue en otro, salvo que la persona pida expresamente cambiarlo. El código y los comandos se mantienen tal cual.`;
  }
  if (country) {
    t += ` País: ${country.name}. Adapta lo que dependa del país (moneda, unidades, leyes y trámites, nombres comerciales, ejemplos, fechas) a ese país; si no estás seguro de una norma local, dilo.`;
  }
  return t + "\n";
}

/** Health: su biblioteca de medicamentos es de Venezuela; avisa si la persona está en otro país. */
export function healthCountryNote(meta: Record<string, unknown> | undefined | null): string {
  const m = (meta ?? {}) as { country?: string };
  const c = countryByCode(m.country);
  if (!c || c.code === "VE") return "";
  return `\n\n[AVISO DE PAÍS] La biblioteca interna de medicamentos corresponde a Venezuela. La persona está en ${c.name}: usa los nombres genéricos y las presentaciones habituales de su país y, si no estás seguro de que un medicamento o marca exista allí, dilo y recomienda confirmarlo con un farmacéutico local.\n`;
}

/** Idioma de la persona: el que eligió, si no el de su país, si no español. */
export function userLang(meta: Record<string, unknown> | undefined | null): Lang {
  const m = (meta ?? {}) as { country?: string; language?: string };
  if (m.language && m.language in LANG_NAME_ES) return m.language as Lang;
  return defaultLang(m.country);
}
