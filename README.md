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

## 01. VISIÓN

KRYTON ECOSYSTEM es una plataforma de inteligencia artificial concebida como un ecosistema modular.

Su arquitectura busca conectar diferentes capacidades de procesamiento, razonamiento, análisis y generación de información mediante una estructura central preparada para integrar múltiples servicios.

## 02. ECOSISTEMA DE MÓDULOS

| Módulo | Funcionalidad |
|:---|:---|
| **CORE** | Chat general, razonamiento, matemáticas, búsqueda y archivos. |
| **HEALTH** | Asistencia especializada en información médica. |
| **TOOLS** | Productividad, documentos, cuestionarios y PDF. |
| **PLATFORM** | Entorno interno de pruebas y calidad. |
| **SENTINEL** | Ciberseguridad defensiva y OSINT. |

*La disponibilidad de cada capacidad depende de su implementación y configuración.*

## 03. ARQUITECTURA TECNOLÓGICA

| Tecnología | Responsabilidad |
|:---|:---|
| Next.js | Framework de aplicación |
| React | Interfaz de usuario |
| TypeScript | Desarrollo tipado |
| Tailwind CSS | Sistema de estilos |
| Supabase | Servicios de backend y persistencia |
| Google GenAI | Integración de inteligencia artificial |
| Cloudflare | Infraestructura de despliegue |
| Python | Herramientas y procesamiento complementario |

## 04. PRINCIPIOS DEL SISTEMA

- **Modularidad:** capacidades organizadas por responsabilidades.
- **Escalabilidad:** arquitectura preparada para crecer.
- **Interoperabilidad:** integración de diferentes proveedores.
- **Multimodalidad:** soporte arquitectónico para diferentes tipos de información.
- **Seguridad:** protección de sesiones, credenciales y datos.
- **Mantenibilidad:** componentes y servicios organizados.

## 05. DIAGRAMA

```mermaid
flowchart TD
    U[Usuario] --> C[Core]
    U --> H[Health]
    U --> T[Tools]
    U --> S[Sentinel]
    C --> B[Cerebro - brain.ts]
    H --> B
    T --> B
    S --> B
    B --> P1[Gemini]
    B --> P2[DeepSeek]
    B --> P3[Groq]
    B --> P4[OpenRouter]
    B --> P5[OpenAI]
    B --> KB[Biblioteca de conocimiento]
    B --> DB[(Supabase)]KRYTON-ECOSYSTEM/
  app/
  components/
  lib/
  public/
  scripts/
  assets/ (logo y banner)
  docs/ARCHITECTURE.md
  README.md
  CONTRIBUTING.md
  SECURITY.md
