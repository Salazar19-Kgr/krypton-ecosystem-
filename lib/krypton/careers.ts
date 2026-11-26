// Catálogo de carreras universitarias de Krypton: sirve para entender de qué carrera habla la persona
// y ofrecerle solo las opciones relacionadas con su pregunta (sin IA, al instante).
export type Career = { name: string; area: string; kw: string[] };

export const AREAS = ["Ingeniería y tecnología", "Salud", "Ciencias", "Sociales y humanidades", "Economía y negocios", "Arte y diseño", "Educación"] as const;

const T: [string, (typeof AREAS)[number], string][] = [
  // Ingeniería y tecnología
  ["Ingeniería Civil", AREAS[0], "estructuras,concreto,hormigon,topografia,hidraulica,suelos,puentes,vigas,cimentacion,construccion,resistencia de materiales"],
  ["Ingeniería Mecánica", AREAS[0], "termodinamica,fluidos,maquinas,brida,inventor,solidworks,autocad,engranajes,resistencia de materiales,soldadura,diseno mecanico,transferencia de calor"],
  ["Ingeniería Eléctrica", AREAS[0], "circuitos,transformadores,potencia,motores,subestaciones,corriente,voltaje,sistemas de potencia,maquinas electricas"],
  ["Ingeniería Electrónica", AREAS[0], "transistores,diodos,microcontrolador,arduino,senales,amplificador,digital,analogico,pcb"],
  ["Ingeniería Industrial", AREAS[0], "produccion,calidad,procesos,plantas,inventarios,ergonomia,investigacion de operaciones,optimizacion,lean,six sigma"],
  ["Ingeniería de Sistemas", AREAS[0], "programacion,algoritmos,base de datos,redes,software,estructuras de datos,sistemas operativos,java,python,sql"],
  ["Ingeniería en Computación", AREAS[0], "programacion,algoritmos,compiladores,arquitectura de computadores,inteligencia artificial,sistemas operativos"],
  ["Ingeniería en Informática", AREAS[0], "programacion,base de datos,software,redes,analisis de sistemas,web"],
  ["Ingeniería de Software", AREAS[0], "requisitos,uml,patrones de diseno,pruebas,scrum,metodologias agiles,arquitectura de software"],
  ["Ciberseguridad", AREAS[0], "hacking etico,criptografia,pentesting,redes,vulnerabilidades,forense digital,seguridad informatica"],
  ["Ciencia de Datos e IA", AREAS[0], "machine learning,aprendizaje automatico,redes neuronales,estadistica,pandas,big data,modelos,regresion"],
  ["Ingeniería Química", AREAS[0], "balance de materia,balances de energia,reactores,operaciones unitarias,destilacion,procesos quimicos,cinetica"],
  ["Ingeniería de Petróleo", AREAS[0], "yacimientos,perforacion,produccion de petroleo,pozos,crudo,hidrocarburos,petrofisica"],
  ["Ingeniería de Minas", AREAS[0], "minas,minerales,explosivos,voladura,yacimientos minerales,geomecanica"],
  ["Ingeniería de Telecomunicaciones", AREAS[0], "antenas,radiofrecuencia,modulacion,comunicaciones,fibra optica,senales,telefonia"],
  ["Ingeniería Mecatrónica", AREAS[0], "robotica,automatizacion,plc,control,sensores,actuadores,arduino"],
  ["Ingeniería en Automatización y Control", AREAS[0], "plc,control,scada,sistemas de control,instrumentacion,laplace,pid"],
  ["Ingeniería Aeronáutica", AREAS[0], "aerodinamica,aviones,propulsion,vuelo,aeronaves,helices"],
  ["Ingeniería Naval", AREAS[0], "buques,barcos,hidrostatica,casco,naval,flotabilidad"],
  ["Ingeniería Ambiental", AREAS[0], "residuos,contaminacion,impacto ambiental,aguas residuales,gestion ambiental,reciclaje"],
  ["Ingeniería Agronómica", AREAS[0], "cultivos,suelos agricolas,riego,fitotecnia,agricultura,plagas,semillas"],
  ["Ingeniería de Alimentos", AREAS[0], "alimentos,conservacion,pasteurizacion,tecnologia de alimentos,inocuidad,fermentacion"],
  ["Ingeniería Biomédica", AREAS[0], "biomedica,equipos medicos,biosenales,instrumentacion medica,biomecanica"],
  ["Ingeniería de Materiales y Metalurgia", AREAS[0], "metalurgia,aleaciones,materiales,fundicion,corrosion,tratamientos termicos,ensayos"],
  ["Ingeniería Geodésica y Topografía", AREAS[0], "geodesia,topografia,gps,agrimensura,cartografia,levantamientos"],
  ["Arquitectura", AREAS[0], "planos,diseno arquitectonico,urbanismo,maqueta,revit,sketchup,estructuras,habitabilidad"],
  // Salud
  ["Medicina", AREAS[1], "caso clinico,historia clinica,anatomia,fisiologia,patologia,farmacologia,semiologia,clinica,diagnostico,cirugia,pediatria,internado"],
  ["Odontología", AREAS[1], "dientes,caries,endodoncia,ortodoncia,periodoncia,protesis,oral"],
  ["Enfermería", AREAS[1], "cuidados,pae,proceso de atencion,pacientes,signos vitales,administracion de medicamentos,nanda"],
  ["Bioanálisis", AREAS[1], "laboratorio clinico,hematologia,parasitologia,inmunologia,bacteriologia,muestras"],
  ["Farmacia", AREAS[1], "medicamentos,farmacologia,farmacotecnia,formulacion,quimica farmaceutica"],
  ["Nutrición y Dietética", AREAS[1], "dietas,nutricion,calorias,macronutrientes,evaluacion nutricional,dietoterapia"],
  ["Fisioterapia", AREAS[1], "rehabilitacion,kinesiologia,musculos,terapia fisica,biomecanica,lesiones"],
  ["Psicología", AREAS[1], "conducta,cognitiva,psicopatologia,test psicologico,terapia,freud,piaget,psicometria,desarrollo humano"],
  ["Medicina Veterinaria", AREAS[1], "animales,veterinaria,zootecnia,ganado,mascotas,sanidad animal"],
  ["Terapia Ocupacional", AREAS[1], "terapia ocupacional,rehabilitacion,discapacidad,actividades de la vida diaria"],
  ["Fonoaudiología", AREAS[1], "lenguaje,voz,audicion,logopedia,deglucion,fonoaudiologia"],
  ["Imagenología y Radiología", AREAS[1], "rayos x,tomografia,resonancia,radiologia,imagenes medicas,ecografia"],
  ["Optometría", AREAS[1], "vision,lentes,optica,refraccion,ojos"],
  ["Salud Pública", AREAS[1], "epidemiologia,bioestadistica,salud comunitaria,promocion de la salud,vigilancia epidemiologica"],
  // Ciencias
  ["Matemáticas", AREAS[2], "calculo,algebra,analisis,topologia,ecuaciones diferenciales,demostracion,teoremas,limites,derivadas,integrales"],
  ["Física", AREAS[2], "mecanica clasica,electromagnetismo,cuantica,optica,relatividad,cinematica,dinamica,ondas"],
  ["Química", AREAS[2], "quimica organica,quimica analitica,estequiometria,enlaces,reacciones,termoquimica,laboratorio quimico"],
  ["Biología", AREAS[2], "genetica,celula,ecologia,evolucion,botanica,zoologia,biologia molecular"],
  ["Geología", AREAS[2], "rocas,minerales,tectonica,estratigrafia,sismologia,geologia"],
  ["Estadística", AREAS[2], "probabilidad,inferencia,regresion,muestreo,distribuciones,hipotesis,spss,r studio"],
  ["Biotecnología", AREAS[2], "adn,cultivo celular,bioprocesos,ingenieria genetica,pcr,enzimas"],
  ["Bioquímica", AREAS[2], "metabolismo,enzimas,proteinas,bioquimica,vias metabolicas"],
  ["Microbiología", AREAS[2], "bacterias,virus,hongos,cultivos microbianos,microbiologia"],
  ["Astronomía", AREAS[2], "astrofisica,estrellas,galaxias,cosmologia,telescopio,planetas"],
  ["Ciencias Ambientales", AREAS[2], "ecosistemas,cambio climatico,biodiversidad,conservacion,sostenibilidad"],
  // Sociales y humanidades
  ["Derecho", AREAS[3], "leyes,codigo civil,codigo penal,constitucion,jurisprudencia,contratos,procesal,derecho mercantil,derecho laboral,sentencia,amparo"],
  ["Ciencias Políticas", AREAS[3], "politica,estado,democracia,partidos,gobierno,politicas publicas"],
  ["Relaciones Internacionales", AREAS[3], "diplomacia,geopolitica,tratados,organismos internacionales,comercio exterior"],
  ["Sociología", AREAS[3], "sociedad,durkheim,weber,marx,estratificacion,investigacion social"],
  ["Trabajo Social", AREAS[3], "comunidad,intervencion social,familia,vulnerabilidad,politicas sociales"],
  ["Antropología", AREAS[3], "cultura,etnografia,antropologia,pueblos originarios,parentesco"],
  ["Historia", AREAS[3], "historiografia,edad media,independencia,revolucion,siglo,fuentes historicas"],
  ["Filosofía", AREAS[3], "etica,metafisica,epistemologia,kant,platon,aristoteles,logica,existencialismo"],
  ["Geografía", AREAS[3], "cartografia,geografia humana,geografia fisica,sig,territorio,climatologia"],
  ["Comunicación Social", AREAS[3], "periodismo,medios,reportaje,comunicacion,radio,television,publicidad,redaccion periodistica"],
  ["Letras y Literatura", AREAS[3], "literatura,poesia,narrativa,analisis literario,gramatica,linguistica,novela"],
  ["Idiomas Modernos y Traducción", AREAS[3], "traduccion,ingles,frances,interpretacion,linguistica aplicada,gramatica"],
  ["Bibliotecología y Archivología", AREAS[3], "biblioteca,catalogacion,archivo,documentacion,gestion documental"],
  ["Arqueología", AREAS[3], "excavacion,arqueologia,yacimiento arqueologico,patrimonio"],
  ["Teología", AREAS[3], "biblia,teologia,doctrina,exegesis,pastoral"],
  // Economía y negocios
  ["Administración", AREAS[4], "gerencia,organizaciones,planificacion,foda,estrategia,administracion de empresas,direccion,liderazgo"],
  ["Contaduría Pública", AREAS[4], "contabilidad,balance general,asientos contables,impuestos,auditoria,estados financieros,costos,niif"],
  ["Economía", AREAS[4], "macroeconomia,microeconomia,oferta y demanda,pib,inflacion,econometria,politica monetaria"],
  ["Mercadeo y Publicidad", AREAS[4], "marketing,mercadeo,marca,publicidad,investigacion de mercados,estrategia comercial,4p"],
  ["Comercio Internacional", AREAS[4], "exportacion,importacion,aduanas,incoterms,logistica internacional,comercio exterior"],
  ["Gerencia de Recursos Humanos", AREAS[4], "talento humano,reclutamiento,nomina,clima organizacional,recursos humanos"],
  ["Finanzas", AREAS[4], "inversiones,valoracion,flujo de caja,mercado de capitales,riesgo financiero,van,tir"],
  ["Turismo y Hotelería", AREAS[4], "turismo,hoteleria,destinos,hospitalidad,agencia de viajes"],
  ["Logística", AREAS[4], "cadena de suministro,almacen,distribucion,transporte,logistica"],
  ["Emprendimiento", AREAS[4], "plan de negocios,startup,modelo canvas,emprender,pitch"],
  // Arte y diseño
  ["Diseño Gráfico", AREAS[5], "identidad visual,logotipo,tipografia,branding,illustrator,photoshop,composicion"],
  ["Diseño Industrial", AREAS[5], "producto,prototipo,ergonomia de producto,diseno de productos,materiales"],
  ["Diseño de Interiores", AREAS[5], "interiorismo,espacios,mobiliario,decoracion,iluminacion"],
  ["Música", AREAS[5], "armonia,solfeo,composicion musical,teoria musical,instrumento,orquesta"],
  ["Cine y Audiovisual", AREAS[5], "guion,cine,edicion de video,direccion de arte,produccion audiovisual,fotografia cinematografica"],
  ["Artes Plásticas", AREAS[5], "pintura,escultura,dibujo,grabado,historia del arte"],
  ["Artes Escénicas", AREAS[5], "teatro,actuacion,danza,puesta en escena"],
  ["Diseño de Moda", AREAS[5], "moda,patronaje,textiles,confeccion,costura"],
  // Educación
  ["Educación Integral", AREAS[6], "planificacion,didactica,primaria,docencia,pedagogia,proyecto de aula,evaluacion educativa"],
  ["Educación Matemática", AREAS[6], "ensenanza de la matematica,didactica de la matematica,docencia matematica"],
  ["Educación Inicial", AREAS[6], "preescolar,ninos,educacion inicial,juego,desarrollo infantil"],
  ["Educación Física y Deporte", AREAS[6], "deporte,entrenamiento,fisiologia del ejercicio,educacion fisica,recreacion"],
  ["Educación Especial", AREAS[6], "necesidades educativas,inclusion,discapacidad,educacion especial"],
];

export const CAREERS: Career[] = T.map(([name, area, kw]) => ({ name, area, kw: kw.split(",") }));

const AREA_WORDS: Record<string, string> = {
  "Ingeniería y tecnología": "ingenieria calculo fisica programacion circuito estructura diagrama",
  Salud: "paciente clinica enfermedad salud medico caso clinico",
  Ciencias: "laboratorio demostracion teorema experimento ecuacion",
  "Sociales y humanidades": "ensayo social politica historia cultura sociedad",
  "Economía y negocios": "empresa mercado costos presupuesto financiero negocio",
  "Arte y diseño": "diseno creativo proyecto artistico portafolio",
  Educación: "clase planificacion alumnos docente",
};

export const norm = (s: string) =>
  " " +
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim() +
  " ";

const has = (n: string, term: string) => n.includes(" " + norm(term).trim() + " ");

const UNI =
  /\b(universidad|universitari[oa]s?|carrera|facultad|semestre|trimestre|pensum|catedra|asignatura|materia|parcial|examen final|tesis|trabajo de grado|tarea|taller|laboratorio|exposicion|informe de laboratorio|monografia|proyecto de grado|pasantia|practicas profesionales|ensayo|prof(esor)?|ucv|usb|ula|unefa|uney|unellez|unimet|ucab)\b/i;

function rank(n: string) {
  return CAREERS.map((c) => {
    let s = 0;
    const base = norm(c.name).trim();
    if (n.includes(" " + base + " ")) s += 12;
    const core = base.replace(/^(ingenieria|licenciatura|educacion) (en |de )?/, "").trim();
    if (core.length > 4 && n.includes(" " + core + " ")) s += 8;
    for (const k of c.kw) if (has(n, k)) s += k.includes(" ") ? 4 : 3;
    return { c, s };
  })
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s);
}

/** ¿La pregunta parece de la universidad o de una carrera? */
export function isUniversityQuery(message: string): boolean {
  const n = norm(message);
  if (UNI.test(n)) return true;
  const r = rank(n);
  return r.length > 0 && r[0].s >= 6;
}

/** Carreras relacionadas con la pregunta: solo las pertinentes, máximo `max`. */
export function suggestCareers(message: string, max = 8): { careers: Career[]; precise: boolean } {
  const n = norm(message);
  const scored = rank(n);
  if (scored.length) return { careers: scored.slice(0, max).map((x) => x.c), precise: true };

  // Sin pistas claras: carreras del área que mejor encaja con las palabras de la pregunta
  let best = "";
  let bs = 0;
  for (const [area, words] of Object.entries(AREA_WORDS)) {
    const s = words.split(" ").filter((w) => has(n, w)).length;
    if (s > bs) {
      bs = s;
      best = area;
    }
  }
  if (best) return { careers: CAREERS.filter((c) => c.area === best).slice(0, max), precise: false };

  const common = ["Medicina", "Derecho", "Ingeniería de Sistemas", "Administración", "Psicología", "Ingeniería Civil", "Contaduría Pública", "Educación Integral"];
  return { careers: common.map((n2) => CAREERS.find((c) => c.name === n2)!).filter(Boolean), precise: false };
}
