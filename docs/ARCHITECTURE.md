# Arquitectura de Krypton Ecosystem

Todos los modulos llaman a un mismo cerebro (lib/krypton/brain.ts), que decide el modo de respuesta y arma el contexto antes de llamar al proveedor de IA.

La cadena de proveedores (lib/krypton/llm.ts) prueba Gemini, DeepSeek, Groq, OpenRouter y OpenAI en orden, saltando el que falle.

Supabase guarda cuentas, planes, pagos y la biblioteca de conocimiento.

Cloudflare Workers sirve la aplicacion en produccion.

## Diagrama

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
    B --> DB[(Supabase)]
```
