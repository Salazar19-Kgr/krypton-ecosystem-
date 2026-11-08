<div align="center">



![Krypton Banner](assets/krypton-banner.png)





![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat&logo=nextdotjs&logoColor=white)




![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)




![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat&logo=tailwindcss&logoColor=white)




![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=flat&logo=supabase&logoColor=white)




![Cloudflare](https://img.shields.io/badge/Cloudflare-F38020?style=flat&logo=cloudflare&logoColor=white)



[REPOSITORIO](https://github.com/Salazar19-Kgr/krypton-ecosystem-) · [ARQUITECTURA](docs/ARCHITECTURE.md) · [SEGURIDAD](SECURITY.md) · [CONTRIBUIR](CONTRIBUTING.md)

</div>

---

## 01. Visión

KRYTON ECOSYSTEM es una plataforma de inteligencia artificial concebida como un ecosistema modular: varios productos independientes (Core, Health, Tools, Sentinel) comparten un mismo cerebro central, la misma biblioteca de conocimiento y la misma cadena de proveedores de IA.

## 02. Ecosistema de módulos

| Módulo | Funcionalidad |
|:---|:---|
| **CORE** | Chat general, razonamiento, matemáticas, búsqueda y archivos. |
| **HEALTH** | Asistencia especializada en información médica, con su propia clave de IA aislada. |
| **TOOLS** | Productividad, documentos, cuestionarios y PDF por plantilla según el tipo de documento. |
| **PLATFORM** | Entorno interno de pruebas, calidad y conexiones de IA. |
| **SENTINEL** | Ciberseguridad defensiva y OSINT, exclusivo de un plan superior. |

## 03. Arquitectura tecnológica

| Tecnología | Responsabilidad |
|:---|:---|
| Next.js (App Router) | Framework de aplicación |
| React | Interfaz de usuario |
| TypeScript | Desarrollo tipado |
| Tailwind CSS | Sistema de estilos |
| Supabase (Postgres) | Cuentas, planes, pagos, conversaciones y biblioteca de conocimiento |
| Google GenAI, DeepSeek, Groq, OpenRouter, OpenAI | Cadena de proveedores de inteligencia artificial |
| Cloudflare Workers | Infraestructura de despliegue en producción |

## 04. El cerebro y la cadena de respaldo

Todo módulo llama a un mismo cerebro (`lib/krypton/brain.ts`), que arma el contexto y entrega la petición a la cadena de proveedores de IA (`lib/krypton/llm.ts`): Gemini, DeepSeek, Groq, OpenRouter y OpenAI, en ese orden. Si uno falla, se salta automáticamente al siguiente. Varias claves de Gemini se reparten al azar (`lib/krypton/keys.ts`) para soportar muchos usuarios a la vez.

### Secuencia de una petición

```mermaid
sequenceDiagram
    actor U as Usuario
    participant C as Modulo
    participant B as Cerebro
    participant KB as Biblioteca
    participant G as Gemini
    participant D as DeepSeek
    U->>C: Envia un mensaje
    C->>B: runKrypton(mensaje, historial)
    B->>KB: Consulta reglas y contexto
    KB-->>B: Reglas + conocimiento relevante
    B->>G: Intenta generar respuesta
    G-->>B: Error o saturado
    B->>D: Reintenta con el siguiente proveedor
    D-->>B: Respuesta generada
    B-->>C: Texto final
    C-->>U: Respuesta mostrada
```

### Mapa de módulos y proveedores

```mermaid
flowchart TD
    U[Usuario] --> CORE[Core]
    U --> HEALTH[Health]
    U --> TOOLS[Tools]
    U --> SENTINEL[Sentinel]
    CORE --> BRAIN[Cerebro - brain.ts]
    HEALTH --> BRAIN
    TOOLS --> BRAIN
    SENTINEL --> BRAIN
    BRAIN --> GEMINI[Gemini]
    BRAIN --> DEEPSEEK[DeepSeek]
    BRAIN --> GROQ[Groq]
    BRAIN --> OPENROUTER[OpenRouter]
    BRAIN --> OPENAI[OpenAI]
    BRAIN --> KB[(Biblioteca de conocimiento)]
    BRAIN --> DB[(Supabase)]
```

### Datos principales en Supabase

```mermaid
erDiagram
    PROFILES ||--o{ CONVERSATIONS : tiene
    CONVERSATIONS ||--o{ MESSAGES : contiene
    PROFILES ||--o{ SUBSCRIPTIONS : tiene
    PROFILES ||--o{ PAYMENTS : reporta
    KB_DOCS }o--|| PROFILES : administrado_por
```

## 05. Principios del sistema

- **Modularidad:** cada capacidad vive en su propio módulo.
- **Resiliencia:** ningún proveedor de IA es un punto único de falla.
- **Escalabilidad:** la carga se reparte entre varias claves y proveedores.
- **Seguridad:** credenciales y sesiones aisladas por módulo.
- **Mantenibilidad:** un cerebro central evita duplicar lógica.

## 06. Estructura del repositorio

```text
KRYTON-ECOSYSTEM/
  app/
  components/
  lib/krypton/
  assets/
  docs/ARCHITECTURE.md
  README.md
  CONTRIBUTING.md
  SECURITY.md
```

## 07. Seguridad

Políticas de manejo de claves y reporte de vulnerabilidades en [SECURITY.md](SECURITY.md).

## 08. Contribuir

Lineamientos de estilo y flujo de trabajo en [CONTRIBUTING.md](CONTRIBUTING.md).

## 09. Estado y licencia

Proyecto privado en desarrollo activo — 2026. Todos los derechos reservados.

---

<div align="center">



![Krypton Logo](assets/krypton-logo.png)



<sub>© Krypton Ecosystem</sub>

</div>
