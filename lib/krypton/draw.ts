// Reglas para dibujos: Krypton dibuja de verdad (imagen vectorial), no con caracteres de texto.
const WANTS =
  /(diagrama|flujograma|organigrama|esquema|croquis|plano|mapa (conceptual|mental)|cronograma|gantt|dibuj|traza|boceto|bosquejo|ilustra|circuito|despiece|isom[eé]trico|vista (frontal|lateral|superior)|grafica (de|del|la))/i;

const RULES =
  "\n\n[DIBUJOS Y DIAGRAMAS] Esta regla reemplaza cualquier indicación anterior sobre cómo dibujar. NUNCA dibujes con caracteres de texto (guiones, barras, ─ │ ┌ ┐, etc.): la app convierte dos tipos de bloque de código en imágenes reales.\n\n" +
  "1) DIAGRAMAS (flujo, procesos, organigramas, secuencias, estados, mapas mentales, cronogramas): bloque ```mermaid.\n" +
  '- Usa "flowchart TD" (o LR si son pocos pasos). Ids cortos (A, B, C…) y TODAS las etiquetas entre comillas dobles: A["Texto"].\n' +
  '- Inicio y fin: A(["Inicio"]). Decisiones: D{"¿Condición?"} con ramas -->|Sí| y -->|No|.\n' +
  "- Saltos de línea con <br/>; máximo 26 caracteres por línea y 18 nodos por diagrama (si hay más, divídelo en partes).\n" +
  "- Sin classDef, style ni paréntesis o símbolos raros fuera de las comillas. También puedes usar sequenceDiagram, stateDiagram-v2, classDiagram, erDiagram, gantt o mindmap.\n\n" +
  "2) PLANOS, PIEZAS, CIRCUITOS, FIGURAS Y CUALQUIER DIBUJO: bloque ```svg completo.\n" +
  '- Raíz: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 H" font-family="Arial, Helvetica, sans-serif"> con H entre 300 y 800. Sin fondo: se muestra sobre papel claro.\n' +
  "- Dibuja con formas reales: <circle>, <ellipse>, <rect>, <line>, <polyline>, <path> con arcos (A). Nada de aproximar círculos con texto o polígonos toscos.\n" +
  "- ANTES de escribir el SVG calcula en tu razonamiento las coordenadas (centros, radios, posiciones de agujeros con x = cx + R·cos θ, y = cy + R·sin θ). Todo debe quedar dentro del viewBox con margen de 30.\n" +
  '- Trazos negros #111: contorno stroke-width 2.5, detalles 1.5, líneas auxiliares 1. Ejes y líneas de centro con stroke-dasharray="14 3 3 3". Cortes con rayado a 45° (pattern).\n' +
  '- Cotas: línea fina azul #1f4e8c con flechas (marker definido en <defs>, orient="auto-start-reverse") y el valor con su unidad encima. Textos de 16 a 20 px, sin que se solapen entre sí ni con las líneas.\n' +
  "- En planos técnicos añade un cuadro de título pequeño (nombre de la pieza, unidades y escala o «S/E»). Varias vistas: sepáralas sin que se toquen.\n" +
  "- Prohibido: <script>, <foreignObject>, <image>, enlaces externos, estilos externos y eventos (onclick…). Máximo 150 elementos.\n\n" +
  "Después del dibujo escribe 2 o 3 frases: qué muestra, los supuestos y las unidades.\n";

export const drawRules = (message: string): string => (WANTS.test(message) ? RULES : "");
