export type Section = { h: string; p: string[] };

export const LEGAL_UPDATED = "9 de noviembre de 2026";

export const TERMS = {
  title: "Términos y condiciones",
  updated: LEGAL_UPDATED,
  intro:
    "Estos Términos y condiciones regulan el uso de Krypton Ecosystem, una plataforma de asistentes de inteligencia artificial. Al iniciar sesión o usar el servicio, aceptas estas condiciones. Si no estás de acuerdo, no uses Krypton.",
  sections: [
    {
      h: "Qué es Krypton Ecosystem",
      p: [
        "Krypton Ecosystem («Krypton») es una plataforma web y aplicación instalable que ofrece asistentes de inteligencia artificial: Krypton Core (conversación, análisis de imágenes y archivos, generación de imágenes, búsqueda de información y matemáticas), Krypton Health (orientación general de salud), Krypton Tools (herramientas de trabajo con documentos) y otros módulos que se anuncien, como Krypton Code. Algunos módulos pueden estar en versión beta o marcados como «próximamente».",
        "Krypton es operado por el equipo de Krypton Ecosystem («el equipo»). Puedes contactarnos por WhatsApp al +58 424 5095002 o por correo a krytonecosistema@gmail.com.",
      ],
    },
    {
      h: "Tu cuenta",
      p: [
        "Para usar Krypton debes iniciar sesión con tu cuenta de Google. Debes tener al menos 18 años o contar con la autorización de tu madre, padre o representante legal.",
        "Eres responsable de la actividad de tu cuenta y de mantener tu dispositivo seguro. La cuenta es personal: no la compartas ni la vendas. La información que nos das debe ser verdadera.",
      ],
    },
    {
      h: "Naturaleza de las respuestas de la IA",
      p: [
        "Las respuestas las genera inteligencia artificial y pueden contener errores, estar incompletas o desactualizadas, incluso en matemáticas, cálculos, fechas, citas y datos. Verifica siempre la información importante antes de actuar.",
        "Krypton no sustituye el criterio de un profesional titulado en medicina, derecho, finanzas, ingeniería u otras áreas. En trabajos académicos, tú eres responsable de revisar los resultados y de cumplir las normas de integridad de tu institución.",
      ],
    },
    {
      h: "Krypton Health",
      p: [
        "Krypton Health ofrece orientación e información general sobre salud, medicamentos y resultados de exámenes. No es una consulta médica, no establece una relación médico-paciente y no reemplaza la valoración de un profesional de la salud.",
        "No lo uses en emergencias. Si presentas dolor de pecho, dificultad para respirar, pérdida de conocimiento, sangrado intenso, señales de ictus, pensamientos de hacerte daño u otra situación grave, llama a los servicios de emergencia de tu zona o acude de inmediato al centro de salud más cercano.",
        "Las dosis y recomendaciones son generales y pueden no ser adecuadas para tu caso (edad, peso, embarazo, alergias, enfermedades o medicamentos en uso). Antes de tomar o suspender un medicamento, confírmalo con un médico o farmacéutico. Tú decides y respondes por tus decisiones de salud y las de las personas a tu cargo.",
        "Krypton Health se apoya en una biblioteca de información general sobre medicamentos y enfermedades elaborada por el equipo. Está pensada para orientarte, no para diagnosticar ni tratar: puede ser incompleta o no corresponder a la presentación exacta que compraste. Lee siempre el prospecto y consulta a un profesional de la salud.",
        "Si indicas para quién es la consulta, su edad, peso, alergias, enfermedades o medicamentos, usamos esos datos únicamente para orientar mejor la respuesta. Para niños y embarazadas, Krypton Health se configura para ser especialmente prudente con las dosis y remitirte a su médico o al prospecto.",
        "Krypton Health solo admite consultas escritas, para evitar errores de transcripción en temas de salud.",
      ],
    },
    {
      h: "Uso aceptable",
      p: [
        "Te comprometes a no usar Krypton para: actividades ilegales o fraudulentas; crear o difundir malware o contenido que dañe a otras personas; contenido sexual que involucre a menores o cualquier forma de explotación infantil; acoso, amenazas, discriminación o suplantación de identidad; obtener o difundir datos personales de terceros sin derecho a hacerlo; ni para vulnerar derechos de autor u otros derechos de terceros.",
        "Tampoco puedes eludir los límites del servicio, automatizar el acceso de forma masiva, extraer o copiar el sistema, revender el acceso o sobrecargar la plataforma. Podemos bloquear contenidos y limitar o suspender cuentas que incumplan estas reglas.",
      ],
    },
    {
      h: "Tu contenido y los resultados",
      p: [
        "Conservas los derechos sobre los textos, imágenes y archivos que envías. Nos autorizas a procesarlos, guardarlos en tu historial y enviarlos a los proveedores tecnológicos indicados en la Política de privacidad, únicamente para prestarte el servicio.",
        "Puedes usar los resultados que Krypton genera para fines personales, académicos o profesionales. Respuestas similares pueden generarse para otras personas, y eres responsable de que tu uso no infrinja derechos de terceros.",
        "Envía solo contenido que tengas derecho a usar. No subas datos personales o de salud de otras personas sin su permiso.",
      ],
    },
    {
      h: "Planes, pagos y suscripciones",
      p: [
        "Krypton ofrece un plan gratuito (Free) y planes de pago (Básico, Pro y Max). Los precios, los límites de mensajes y las funciones de cada plan se muestran en la sección Planes y pueden cambiar; los cambios no afectan el período ya pagado.",
        "Por ahora los pagos se hacen por los métodos que indica la aplicación o el equipo. Después de pagar, debes reportar el pago con su referencia en la sección Planes. El equipo verifica el pago y activa el plan por el período acordado (por ejemplo, 30 días). La activación puede tardar mientras se verifica. El plan no se renueva automáticamente: al vencer, tu cuenta vuelve al plan Free hasta que pagues de nuevo.",
        "Las funciones marcadas como «próximamente» no están garantizadas ni tienen fecha comprometida. Los precios pueden no incluir comisiones o impuestos de tu medio de pago.",
        "Los pagos ya verificados y activados no son reembolsables, salvo error de cobro o una falla grave del servicio atribuible a Krypton, que el equipo evaluará caso por caso. Reportar un pago falso o ajeno puede causar la suspensión de la cuenta. Para planes anuales o condiciones especiales, habla con el equipo.",
      ],
    },
    {
      h: "Límites de uso y disponibilidad",
      p: [
        "Para proteger el servicio, cada plan tiene límites de mensajes por minuto y por día, y funciones como la generación de imágenes y las notas de voz pueden tener límites adicionales. Si llegas al límite, deberás esperar o mejorar tu plan.",
        "Krypton se ofrece «tal cual» y en versión beta. No garantizamos que funcione sin interrupciones, sin errores o con una velocidad concreta. Podemos realizar mantenimiento y cambiar o retirar funciones y modelos de inteligencia artificial.",
      ],
    },
    {
      h: "Notas de voz",
      p: [
        "En Krypton Core puedes dictar mensajes con el micrófono. El audio se envía a Google (modelos Gemini) únicamente para convertirlo en texto, y no lo guardamos en nuestros servidores. El texto resultante se envía como mensaje y se guarda en tu historial como cualquier otro. Revisa siempre que se haya entendido bien, porque la transcripción puede cometer errores.",
        "Cada nota de voz puede durar hasta 2 minutos y cuenta para un límite por minuto y por día según tu plan.",
      ],
    },
    {
      h: "Servicios de terceros",
      p: [
        "Krypton usa servicios de terceros (por ejemplo, proveedores de inteligencia artificial, búsqueda, alojamiento y almacenamiento). Su disponibilidad y sus propias condiciones no dependen de nosotros. Las respuestas que incluyen fuentes enlazan a sitios externos sobre los que no tenemos control.",
      ],
    },
    {
      h: "Propiedad intelectual",
      p: [
        "El software, el diseño, la marca, los textos y el contenido propio de Krypton Ecosystem pertenecen al equipo. No puedes copiarlos, modificarlos ni usarlos para crear un servicio competidor sin autorización escrita.",
      ],
    },
    {
      h: "Suspensión y terminación",
      p: [
        "Puedes dejar de usar Krypton cuando quieras y borrar tu historial desde Ajustes. Para eliminar tu cuenta y los datos asociados, escríbenos por WhatsApp o a krytonecosistema@gmail.com.",
        "Podemos suspender o cancelar tu acceso si incumples estos términos, si hay riesgo para la seguridad del servicio o si la ley lo exige. Si cancelamos una cuenta de pago por incumplimiento, no habrá reembolso del período restante.",
      ],
    },
    {
      h: "Limitación de responsabilidad",
      p: [
        "En la máxima medida permitida por la ley, el equipo no responde por daños indirectos, pérdida de datos, de ingresos o de oportunidades, ni por decisiones médicas, legales, financieras, académicas o de cualquier otro tipo tomadas con base en las respuestas de Krypton. Nuestra responsabilidad total frente a ti se limita, como máximo, a lo que hayas pagado por el servicio en los tres meses anteriores al hecho. Nada de esto limita derechos que la ley no permita limitar.",
      ],
    },
    {
      h: "Cambios en estos términos",
      p: [
        "Podemos actualizar estos términos. Indicaremos la fecha de la última actualización y, si el cambio es importante, avisaremos en la aplicación. Si sigues usando Krypton después del cambio, lo aceptas.",
      ],
    },
    {
      h: "Ley aplicable y contacto",
      p: [
        "Estos términos se rigen por las leyes de la República Bolivariana de Venezuela. Para cualquier duda, reclamo o solicitud, contáctanos por WhatsApp al +58 424 5095002 o por correo a krytonecosistema@gmail.com.",
      ],
    },
  ] as Section[],
};

export const PRIVACY = {
  title: "Política de privacidad",
  updated: LEGAL_UPDATED,
  intro:
    "Esta Política de privacidad explica qué datos recopila Krypton Ecosystem, para qué los usa, con quién los comparte y qué derechos tienes. Al usar Krypton aceptas este tratamiento.",
  sections: [
    {
      h: "Quién es responsable",
      p: ["El responsable del tratamiento de tus datos es el equipo de Krypton Ecosystem. Contacto: WhatsApp +58 424 5095002 o por correo a krytonecosistema@gmail.com."],
    },
    {
      h: "Datos que recopilamos",
      p: [
        "Cuenta: al iniciar sesión con Google recibimos tu nombre, tu correo electrónico y, si tu cuenta la tiene, tu foto de perfil. No recibimos tu contraseña de Google.",
        "Contenido: los mensajes que escribes, los archivos e imágenes que adjuntas, las respuestas generadas y las imágenes que creas. Se guardan en tu historial para que puedas continuar tus conversaciones.",
        "Planes y pagos: tu plan, su vigencia y los pagos que reportas (plan, método, referencia, monto y fecha). No recibimos ni guardamos números de tarjeta.",
        "Uso y datos técnicos: cantidad y fecha de tus mensajes para aplicar límites, errores del servicio y registros técnicos básicos del alojamiento (como la dirección IP y el tipo de dispositivo).",
        "Preferencias: tus ajustes de animaciones y color se guardan en tu dispositivo.",
        "País e idioma: al entrar te pedimos tu país y puedes elegir tu idioma. Se guardan en tu cuenta para adaptar las respuestas y el contenido a tu región y para saber en qué países hace falta el servicio. No se usan para publicidad.",
        "Voz: si usas el micrófono en Krypton Core, el audio se envía a Google (Gemini) solo para transcribirlo y no lo guardamos. Guardamos el texto resultante como cualquier otro mensaje y la cantidad de notas de voz para aplicar límites.",
        "Datos del formulario de Krypton Health: si indicas para quién es la consulta, edad, peso, alergias, enfermedades o medicamentos, esa información se guarda solo en tu dispositivo y se envía junto con tu consulta para orientar la respuesta.",
      ],
    },
    {
      h: "Para qué usamos tus datos",
      p: [
        "Para prestarte el servicio: responder, analizar archivos, guardar tu historial y mantener tu sesión iniciada. Para aplicar los límites de cada plan, verificar pagos y activar tu plan. Para mantener la seguridad, prevenir abusos y corregir fallas. Para atender tus consultas de soporte.",
        "No vendemos tus datos ni los usamos para publicidad de terceros.",
      ],
    },
    {
      h: "Con quién los compartimos",
      p: [
        "Para funcionar, enviamos tus mensajes y archivos a proveedores tecnológicos que los procesan en nombre de Krypton: Supabase (base de datos e inicio de sesión), Cloudflare (alojamiento), Google (inicio de sesión y modelos Gemini) y, según la consulta, otros proveedores de inteligencia artificial y búsqueda como DeepSeek, OpenAI, Groq, OpenRouter, Perplexity y Tavily; Wikipedia para consultas de información; y Cloudinary para guardar las imágenes generadas.",
        "Cada proveedor trata los datos según sus propias políticas de privacidad. Krypton no entrena modelos propios con tus conversaciones.",
        "Solo compartimos datos con autoridades si una ley o una orden válida lo exige, o para proteger la seguridad de las personas y del servicio.",
      ],
    },
    {
      h: "Datos de salud",
      p: [
        "Krypton Health puede recibir información de salud que tú escribes o adjuntas (síntomas, medicamentos, exámenes, radiografías). Es información sensible. La usamos solo para responderte y guardarla en tu historial, y se envía a los proveedores de inteligencia artificial indicados para procesarla. No la usamos para publicidad.",
        "Comparte únicamente lo necesario y no subas datos de salud de otras personas sin su permiso. Puedes borrar tu historial en cualquier momento.",
        "Krypton Health usa una biblioteca propia de información sobre medicamentos y enfermedades para fundamentar sus respuestas; esa biblioteca no contiene datos de las personas. Los datos que indicas en el formulario de entrada y en Ajustes de Health se guardan solo en tu dispositivo, y puedes cambiarlos o borrarlos en cualquier momento.",
      ],
    },
    {
      h: "Acceso interno",
      p: [
        "El equipo técnico tiene acceso administrativo a la base de datos y lo usa solo para soporte, seguridad, verificación de pagos y mantenimiento. Los usuarios solo pueden ver sus propios datos.",
      ],
    },
    {
      h: "Cuánto tiempo conservamos los datos",
      p: [
        "Conservamos tu historial mientras tengas cuenta o hasta que lo borres desde Ajustes, con la opción «Borrar mi historial». Los registros de pagos y planes se conservan mientras sean necesarios para control contable, seguridad y resolución de reclamos. Las copias de seguridad y los registros técnicos pueden persistir por un tiempo limitado después de un borrado.",
      ],
    },
    {
      h: "Tus derechos",
      p: [
        "Puedes pedirnos acceder a tus datos, corregirlos, eliminarlos, limitar su uso, oponerte al tratamiento o retirar tu consentimiento. Para ejercer estos derechos o eliminar tu cuenta, escríbenos por WhatsApp al +58 424 5095002 o por correo a krytonecosistema@gmail.com. Responderemos en un plazo razonable.",
      ],
    },
    {
      h: "Seguridad",
      p: [
        "Usamos conexión cifrada (HTTPS), autenticación con Google, reglas de acceso por usuario en la base de datos y acceso administrativo restringido. Ningún sistema es totalmente seguro: protege tu dispositivo y tu cuenta de Google.",
      ],
    },
    {
      h: "Sesión, cookies y almacenamiento local",
      p: [
        "Usamos cookies necesarias para mantener tu sesión iniciada y almacenamiento local para guardar tus preferencias. La aplicación instalable guarda archivos en caché para cargar más rápido. No usamos cookies de publicidad.",
      ],
    },
    {
      h: "Menores de edad",
      p: [
        "Krypton no está dirigido a menores de 18 años sin la autorización de su representante legal. Si detectamos datos de un menor sin esa autorización, los eliminaremos.",
      ],
    },
    {
      h: "Transferencias internacionales",
      p: [
        "Algunos proveedores procesan datos en otros países. Al usar Krypton aceptas esa transferencia, que se limita a lo necesario para darte el servicio.",
      ],
    },
    {
      h: "Cambios en esta política",
      p: [
        "Podemos actualizar esta política. Publicaremos la fecha de la última actualización y avisaremos en la aplicación si el cambio es importante.",
      ],
    },
    {
      h: "Contacto",
      p: ["Dudas o solicitudes sobre tus datos: WhatsApp +58 424 5095002 o por correo a krytonecosistema@gmail.com."],
    },
  ] as Section[],
};
