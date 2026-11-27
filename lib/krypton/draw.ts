// Reglas para dibujos y diagramas hechos con texto: líneas continuas, sin huecos.
const WANTS = /(diagrama|flujograma|organigrama|esquema|croquis|plano|mapa conceptual|cronograma|dibuj)/i;

const RULES =
  "\n\n[DIBUJOS Y DIAGRAMAS] Esta regla reemplaza cualquier indicación anterior sobre los caracteres para dibujar.\n" +
  "- Dibuja dentro de UN bloque de código sin lenguaje, con caracteres de caja: esquinas ┌ ┐ └ ┘, líneas ─ │, uniones ├ ┤ ┬ ┴ ┼ y flechas ▼ ▲ ► ◄.\n" +
  "- Nunca formes líneas con guiones, guiones bajos, puntos ni signos sueltos, y no dejes huecos en los bordes.\n" +
  "- Todo cuadro va cerrado y con el mismo ancho en todas sus filas; el texto va centrado dentro y los espacios solo sirven de relleno.\n" +
  "- Las flechas van centradas y tocan las líneas del cuadro.\n" +
  "- Máximo 56 columnas de ancho para que se vea bien en el teléfono; si no cabe, divide el diagrama en partes.\n" +
  "- Antes de escribir decide el ancho de cada cuadro y cuenta los caracteres para que las líneas verticales queden alineadas.\n" +
  "- Después del dibujo explica en dos o tres frases qué muestra.\n";

export const drawRules = (message: string): string => (WANTS.test(message) ? RULES : "");
