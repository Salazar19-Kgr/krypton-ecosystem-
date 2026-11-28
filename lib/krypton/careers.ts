// Carreras universitarias de Krypton, con sus ramas: carrera -> rama o especialidad.
// Sirve para entender de qué carrera habla la persona y ofrecerle solo las opciones relacionadas con su pregunta (sin IA, al instante).
export type Branch = { name: string; kw: string[] };
export type Family = { id: string; name: string; area: string; kw: string[]; branches: Branch[] };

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

// "Rama:palabra,palabra" -> las palabras ayudan a reconocerla en la pregunta
const mk = (id: string, name: string, area: string, kw: string, branches: string[]): Family => ({
  id,
  name,
  area,
  kw: kw.split(","),
  branches: branches.map((b) => {
    const [n, k] = b.split(":");
    return { name: n, kw: k ? k.split(",") : [] };
  }),
});

export const FAMILIES: Family[] = [
  mk("ing", "Ingeniería", "Ingeniería y tecnología", "ingenieria,ingeniero,calculo,fisica,circuito,estructura,planos,diseno,proyecto", [
    "Sistemas:programacion,algoritmos,base de datos,redes,software,estructuras de datos,sql,java,python",
    "Computación:compiladores,arquitectura de computadores,inteligencia artificial,sistemas operativos",
    "Informática:base de datos,analisis de sistemas,web,programacion",
    "Software:requisitos,uml,patrones de diseno,scrum,pruebas de software",
    "Ciberseguridad:hacking etico,criptografia,pentesting,vulnerabilidades,forense digital",
    "Datos e Inteligencia Artificial:machine learning,redes neuronales,estadistica,pandas,big data",
    "Telecomunicaciones:antenas,radiofrecuencia,modulacion,fibra optica,telefonia",
    "Eléctrica:circuitos,transformadores,potencia,motores,subestaciones,voltaje,maquinas electricas",
    "Electrónica:transistores,diodos,microcontrolador,arduino,amplificador,pcb",
    "Electromecánica:motores,mantenimiento industrial,accionamientos,maquinas electricas,neumatica,hidraulica industrial",
    "Mecánica:termodinamica,fluidos,brida,inventor,solidworks,engranajes,resistencia de materiales,soldadura,transferencia de calor",
    "Automotriz:motor,vehiculos,transmision,suspension,frenos,inyeccion,diagnostico automotriz,combustion",
    "Mecatrónica:robotica,automatizacion,plc,sensores,actuadores",
    "Automatización y Control:plc,scada,control,instrumentacion,laplace,pid",
    "Industrial:produccion,calidad,procesos,inventarios,ergonomia,investigacion de operaciones,lean",
    "Civil:estructuras,concreto,hormigon,topografia,hidraulica,suelos,puentes,vigas,cimentacion",
    "Sanitaria e Hidráulica:acueductos,alcantarillado,tratamiento de agua,hidrologia",
    "Química:balance de materia,reactores,operaciones unitarias,destilacion,cinetica",
    "Petróleo:yacimientos,perforacion,pozos,crudo,hidrocarburos",
    "Minas:minerales,explosivos,voladura,geomecanica",
    "Geodésica y Topografía:geodesia,gps,agrimensura,levantamientos",
    "Aeronáutica:aerodinamica,aviones,propulsion,vuelo",
    "Naval:buques,barcos,hidrostatica,casco",
    "Ambiental:residuos,contaminacion,impacto ambiental,aguas residuales",
    "Agronómica:cultivos,riego,fitotecnia,plagas",
    "De Alimentos:pasteurizacion,inocuidad,fermentacion,tecnologia de alimentos",
    "Biomédica:equipos medicos,biosenales,instrumentacion medica",
    "Materiales y Metalurgia:metalurgia,aleaciones,fundicion,corrosion",
    "Energías Renovables:solar,eolica,fotovoltaica,biomasa",
    "Seguridad Industrial:riesgos laborales,higiene industrial,seguridad industrial",
    "Textil:hilados,tejidos,textil",
    "Forestal:bosques,madera,silvicultura",
  ]),
  mk("med", "Medicina", "Salud", "medicina,medico,paciente,clinica,enfermedad,diagnostico,tratamiento,sintomas,anatomia,fisiologia,farmacologia,caso clinico", [
    "Medicina General:atencion primaria,semiologia,historia clinica,anamnesis",
    "Cardiología:corazon,ecg,electrocardiograma,hipertension,infarto,insuficiencia cardiaca,arritmias",
    "Ginecología y Obstetricia:embarazo,parto,cesarea,menstruacion,cuello uterino,prenatal,ginecologia",
    "Pediatría:ninos,neonatologia,vacunas,crecimiento,lactante",
    "Cirugía General:cirugia,apendicitis,hernia,colecistectomia,herida quirurgica",
    "Traumatología y Ortopedia:fracturas,huesos,luxacion,traumatologia",
    "Neurología:cerebro,epilepsia,acv,neuropatia",
    "Psiquiatría:depresion,esquizofrenia,trastorno bipolar,psicofarmacos",
    "Dermatología:piel,dermatitis,acne,lesiones cutaneas",
    "Oftalmología:ojos,retina,glaucoma,cataratas",
    "Otorrinolaringología:oido,nariz,garganta,sinusitis,otitis",
    "Urología:rinon,vejiga,prostata",
    "Endocrinología:diabetes,tiroides,hormonas,insulina",
    "Gastroenterología:higado,estomago,colon,hepatitis,gastritis",
    "Neumología:pulmon,asma,epoc,neumonia",
    "Nefrología:insuficiencia renal,dialisis",
    "Hematología:anemia,leucemia,coagulacion",
    "Oncología:cancer,quimioterapia,tumores",
    "Infectología:infecciones,antibioticos,vih,dengue,tuberculosis",
    "Anestesiología:anestesia,sedacion,analgesia",
    "Medicina Interna:pacientes adultos,enfermedades cronicas",
    "Emergencias y Cuidados Intensivos:terapia intensiva,urgencias,reanimacion,shock",
    "Geriatría:adulto mayor",
    "Anatomía Patológica:biopsia,histologia,patologia",
    "Medicina Legal y Forense:forense,autopsia,medicina legal",
    "Medicina Familiar y Comunitaria:comunidad,medicina familiar",
  ]),
  mk("odo", "Odontología", "Salud", "odontologia,dientes,dental,muelas,bucal,oral,caries,encias", [
    "Odontología General:operatoria,restauraciones,obturaciones",
    "Ortodoncia:brackets,maloclusion",
    "Endodoncia:conducto,pulpa",
    "Periodoncia:encias,periodontitis",
    "Cirugía Bucal y Maxilofacial:extraccion,cordales,maxilofacial",
    "Odontopediatría:ninos,dientes de leche",
    "Rehabilitación y Prótesis:protesis,coronas,implantes",
    "Radiología Oral:radiografia dental",
  ]),
  mk("vet", "Veterinaria", "Salud", "veterinaria,animales,mascotas,ganado,perros,gatos,zootecnia", [
    "Clínica de Pequeños Animales:perros,gatos,mascotas",
    "Grandes Animales y Producción:bovinos,equinos,porcinos,ganado",
    "Zootecnia:nutricion animal,produccion animal",
    "Salud Pública Veterinaria:zoonosis,inocuidad",
    "Fauna Silvestre:fauna,conservacion",
    "Acuicultura:peces,acuicultura",
  ]),
  mk("enf", "Enfermería", "Salud", "enfermeria,cuidados,pacientes,signos vitales,pae,nanda", [
    "Enfermería General:proceso de atencion,administracion de medicamentos",
    "Cuidados Críticos:uci,terapia intensiva",
    "Pediátrica y Neonatal:neonatos,ninos",
    "Quirúrgica:quirofano,instrumentacion",
    "Materno Infantil:embarazo,parto,puerperio",
    "Comunitaria y Salud Pública:comunidad,vacunacion",
    "Salud Mental:psiquiatria",
    "Geriátrica:adulto mayor",
  ]),
  mk("far", "Farmacia y Bioanálisis", "Salud", "farmacia,bioanalisis,laboratorio clinico,medicamentos,muestras,reactivos", [
    "Farmacia Clínica:farmacologia,interacciones,dosis",
    "Farmacotecnia:formulacion,preparados",
    "Industria Farmacéutica:produccion farmaceutica,control de calidad",
    "Hematología y Banco de Sangre:hemograma,transfusion",
    "Microbiología Clínica:cultivos,bacterias,antibiograma",
    "Inmunología y Química Clínica:serologia,quimica clinica",
    "Parasitología:parasitos,coproanalisis",
  ]),
  mk("nut", "Nutrición y Dietética", "Salud", "nutricion,dietas,calorias,alimentacion,dietetica", [
    "Nutrición Clínica:dietoterapia",
    "Nutrición Deportiva:rendimiento,deportistas",
    "Nutrición Comunitaria:salud publica,programas alimentarios",
    "Servicios de Alimentación:menus,comedores",
  ]),
  mk("fis", "Fisioterapia y Rehabilitación", "Salud", "fisioterapia,rehabilitacion,kinesiologia,terapia fisica,musculos,lesiones", [
    "Musculoesquelética:lesiones,tendones",
    "Neurológica:rehabilitacion neurologica",
    "Deportiva:lesiones deportivas",
    "Respiratoria:ventilacion,terapia respiratoria",
    "Terapia Ocupacional:actividades de la vida diaria",
    "Fonoaudiología:lenguaje,voz,audicion",
  ]),
  mk("psi", "Psicología", "Salud", "psicologia,conducta,mente,terapia,cognitiva,test psicologico,psicopatologia", [
    "Clínica:psicopatologia,terapia,diagnostico psicologico",
    "Educativa:aprendizaje,orientacion escolar",
    "Organizacional:clima laboral,seleccion de personal",
    "Social y Comunitaria:comunidad,intervencion",
    "Forense:peritaje,psicologia juridica",
    "Neuropsicología:cerebro,funciones ejecutivas",
    "Deportiva:rendimiento deportivo",
  ]),
  mk("der", "Derecho", "Sociales y humanidades", "derecho,leyes,codigo,constitucion,jurisprudencia,contrato,sentencia,abogado,juridico", [
    "Civil:codigo civil,obligaciones,bienes,sucesiones",
    "Penal:codigo penal,delito,penas,proceso penal",
    "Mercantil:sociedades,derecho mercantil,comerciante",
    "Laboral:derecho laboral,trabajadores,despido,prestaciones",
    "Constitucional y Administrativo:constitucion,amparo,administracion publica",
    "Tributario:impuestos,tributos,seniat",
    "Procesal:procedimiento,demanda,pruebas,recursos",
    "Familia y Menores:matrimonio,divorcio,custodia,menores",
    "Internacional:tratados,derecho internacional",
    "Notarial y Registral:notaria,registro,documentos",
    "Propiedad Intelectual:patentes,marcas,derechos de autor",
  ]),
  mk("adm", "Administración y Negocios", "Economía y negocios", "administracion,empresa,gerencia,negocio,estrategia,organizacion,mercado", [
    "Administración General:foda,planificacion,direccion,liderazgo",
    "Mercadeo y Publicidad:marketing,marca,investigacion de mercados,4p",
    "Recursos Humanos:talento humano,reclutamiento,nomina,clima organizacional",
    "Finanzas:inversiones,flujo de caja,mercado de capitales,van,tir",
    "Comercio Internacional:exportacion,importacion,aduanas,incoterms",
    "Logística y Cadena de Suministro:almacen,distribucion,transporte",
    "Emprendimiento:plan de negocios,startup,modelo canvas",
    "Banca y Seguros:banca,seguros,credito",
    "Gestión Pública:politicas publicas,presupuesto publico",
  ]),
  mk("con", "Contaduría y Auditoría", "Economía y negocios", "contabilidad,contaduria,balance,asientos,auditoria,impuestos,costos,estados financieros", [
    "Contabilidad General:asiento contable,asientos contables,balance general,niif",
    "Costos:costeo,costos de produccion",
    "Auditoría:auditoria,control interno",
    "Tributaria:impuestos,declaracion,iva,islr",
    "Finanzas Corporativas:estados financieros,analisis financiero",
  ]),
  mk("eco", "Economía", "Economía y negocios", "economia,macroeconomia,microeconomia,pib,inflacion,oferta,demanda,econometria", [
    "Macroeconomía:pib,inflacion,politica monetaria",
    "Microeconomía:oferta y demanda,elasticidad,mercados",
    "Econometría:regresion,series de tiempo",
    "Desarrollo Económico:desarrollo,pobreza",
    "Economía Internacional:comercio exterior,tipo de cambio",
  ]),
  mk("tur", "Turismo, Hotelería y Gastronomía", "Economía y negocios", "turismo,hoteleria,gastronomia,cocina,restaurante,hospitalidad", [
    "Turismo:destinos,agencia de viajes,patrimonio turistico",
    "Hotelería:hospitalidad,hotel,recepcion",
    "Gastronomía:cocina,recetas,tecnicas culinarias",
    "Pastelería y Repostería:pasteleria,reposteria",
    "Gestión de Restaurantes:restaurante,menu",
  ]),
  mk("com", "Comunicación y Periodismo", "Sociales y humanidades", "comunicacion,periodismo,medios,publicidad,audiovisual,reportaje,redaccion", [
    "Periodismo:reportaje,cronica,redaccion periodistica",
    "Publicidad:campana,creatividad publicitaria",
    "Audiovisual:radio,television,produccion audiovisual",
    "Relaciones Públicas:imagen corporativa,comunicacion organizacional",
    "Comunicación Digital:redes sociales,community manager",
  ]),
  mk("edu", "Educación", "Educación", "educacion,docencia,didactica,pedagogia,planificacion,clase,alumnos,docente", [
    "Educación Integral:proyecto de aula,primaria",
    "Educación Inicial:preescolar,ninos",
    "Matemática:ensenanza de la matematica",
    "Lengua y Literatura:lectura,escritura",
    "Ciencias Naturales:ciencias de la naturaleza",
    "Ciencias Sociales:geografia,historia",
    "Educación Física y Deporte:deporte,entrenamiento",
    "Educación Especial:inclusion,necesidades educativas",
    "Idiomas:ingles,frances",
    "Informática Educativa:tecnologia educativa",
  ]),
  mk("cie", "Ciencias Exactas y Naturales", "Ciencias", "ciencias,matematicas,fisica,quimica,biologia,laboratorio,experimento,teorema", [
    "Matemáticas:calculo,algebra,analisis,topologia,ecuaciones diferenciales,demostracion,limites,derivadas,integrales",
    "Física:mecanica clasica,electromagnetismo,cuantica,optica,relatividad,cinematica",
    "Química:quimica organica,quimica analitica,estequiometria,enlaces,termoquimica",
    "Biología:genetica,celula,ecologia,evolucion,botanica,zoologia",
    "Estadística:probabilidad,inferencia,regresion,muestreo,hipotesis",
    "Geología:rocas,tectonica,estratigrafia,sismologia",
    "Astronomía:astrofisica,estrellas,galaxias",
    "Biotecnología:adn,cultivo celular,pcr",
    "Bioquímica:metabolismo,enzimas,proteinas",
    "Microbiología:bacterias,virus,hongos",
    "Ciencias Ambientales:ecosistemas,cambio climatico,biodiversidad",
  ]),
  mk("hum", "Humanidades y Ciencias Sociales", "Sociales y humanidades", "historia,filosofia,sociologia,antropologia,politica,sociedad,cultura,ensayo", [
    "Historia:historiografia,independencia,revolucion,fuentes historicas",
    "Filosofía:etica,metafisica,epistemologia,kant,platon,logica",
    "Sociología:durkheim,weber,marx,investigacion social",
    "Antropología:etnografia,pueblos originarios",
    "Trabajo Social:intervencion social,familia,vulnerabilidad",
    "Ciencias Políticas:democracia,estado,partidos,politicas publicas",
    "Relaciones Internacionales:diplomacia,geopolitica,organismos internacionales",
    "Geografía:cartografia,geografia humana,territorio",
    "Letras y Literatura:literatura,poesia,narrativa,analisis literario,linguistica",
    "Idiomas y Traducción:traduccion,interpretacion",
    "Bibliotecología y Archivología:catalogacion,archivo",
    "Arqueología:excavacion,patrimonio",
    "Teología:biblia,doctrina,exegesis",
  ]),
  mk("arq", "Arquitectura y Urbanismo", "Arte y diseño", "arquitectura,planos,urbanismo,maqueta,construccion,diseno arquitectonico", [
    "Arquitectura:revit,sketchup,habitabilidad,diseno arquitectonico",
    "Urbanismo:ciudad,planificacion urbana",
    "Diseño de Interiores:interiorismo,mobiliario",
    "Paisajismo:jardines,espacios publicos",
    "Restauración y Patrimonio:patrimonio,restauracion",
  ]),
  mk("dis", "Diseño y Arte", "Arte y diseño", "diseno,arte,creativo,grafico,musica,cine,pintura,portafolio", [
    "Diseño Gráfico:identidad visual,logotipo,tipografia,branding",
    "Diseño Industrial:producto,prototipo",
    "Diseño de Moda:patronaje,textiles,confeccion",
    "Cine y Audiovisual:guion,edicion de video,direccion de arte",
    "Música:armonia,solfeo,teoria musical,composicion musical",
    "Artes Plásticas:pintura,escultura,dibujo",
    "Artes Escénicas:teatro,actuacion,danza",
    "Fotografía:fotografia,iluminacion",
    "Animación y Videojuegos:animacion,videojuegos,3d",
  ]),
  mk("avi", "Aviación y Marina", "Ingeniería y tecnología", "aviacion,piloto,aeronave,vuelo,marina,navegacion,buque", [
    "Piloto Comercial:vuelo,navegacion aerea,meteorologia aeronautica",
    "Mantenimiento Aeronáutico:aeronaves,mantenimiento de aeronaves",
    "Control de Tránsito Aéreo:torre de control,trafico aereo",
    "Marina Mercante:navegacion maritima,buque,carga maritima",
  ]),
];

const CUE =
  /\b(diagrama|esquema|mapa conceptual|cuadro comparativo|resumen|informe|presentacion|diapositivas|ejercicios?|problema|caso clinico|proyecto|investigacion|calcular|disenar|diseno)\b/;
const STRONG =
  /\b(universidad|universitari[oa]s?|carrera|facultad|semestre|trimestre|pensum|catedra|asignatura|parcial|examen|examen final|tesis|trabajo de grado|trabajo final|trabajo practico|informe de laboratorio|monografia|proyecto de grado|pasantia|practicas profesionales|ucv|usb|ula|unefa|uney|unellez|unimet|ucab)\b/;
const WEAK = /\b(tarea|taller|ensayo|laboratorio|exposicion|materia|profesor|profesora|informe|presentacion|ejercicios?)\b/;

function branchScore(n: string, b: Branch): number {
  let s = 0;
  if (has(n, b.name)) s += 6;
  for (const k of b.kw) if (has(n, k)) s += k.includes(" ") ? 4 : 3;
  return s;
}

function familyScore(n: string, f: Family): number {
  let s = 0;
  if (has(n, f.name)) s += 10;
  for (const k of f.kw) if (has(n, k)) s += 2;
  let bs = 0;
  for (const b of f.branches) bs += branchScore(n, b);
  return s + Math.min(bs, 12);
}

function rankFamilies(n: string) {
  return FAMILIES.map((f) => ({ f, s: familyScore(n, f) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s);
}

/** ¿La pregunta parece de la universidad o de una carrera? */
export function isUniversityQuery(message: string): boolean {
  const n = norm(message);
  if (STRONG.test(n)) return true;
  const r = rankFamilies(n);
  const top = r.length ? r[0].s : 0;
  // Investigar o aprender un tema no activa la encuesta: hace falta señal de tarea o entrega.
  if (!WEAK.test(n)) return false;
  return top >= 3 && (CUE.test(n) || top >= 5);
}

/** Carreras relacionadas con la pregunta: solo las pertinentes, máximo `max`. */
export function suggestFamilies(message: string, max = 6): Family[] {
  const r = rankFamilies(norm(message));
  if (r.length) return r.slice(0, max).map((x) => x.f);
  return ["med", "ing", "der", "adm", "psi", "edu"].map((id) => FAMILIES.find((f) => f.id === id)!);
}

/** Ramas de una carrera: primero las que más encajan con la pregunta. */
export function rankBranches(family: Family, message: string, max = 8): { top: Branch[]; all: Branch[] } {
  const n = norm(message);
  const scored = family.branches.map((b, i) => ({ b, i, s: branchScore(n, b) }));
  const all = [...scored].sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.b);
  const hits = all.filter((b) => branchScore(n, b) > 0);
  const top = (hits.length ? hits : all).slice(0, max);
  return { top, all };
}

/** Instrucciones para responder según la carrera elegida. */
export function careerPrompt(label: string | null | undefined): string {
  const clean = (label ?? "").replace(/[\[\]\r\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);
  if (!clean || /^ninguna$/i.test(clean)) return "";
  return (
    "\n\n[CONTEXTO UNIVERSITARIO] La persona estudia: " +
    clean +
    ". Responde como un tutor experto de esa carrera:\n" +
    "- Usa la terminología, los métodos, las normas y el formato de entrega propios de esa carrera (unidades, normativas, citas, estructura de informes).\n" +
    "- Entrega la solución completa y ordenada, con los pasos y el porqué de cada uno, para que el estudiante la entienda y pueda explicarla.\n" +
    "- No hagas interrogatorios: si falta un dato imprescindible, toma un supuesto razonable y decláralo.\n" +
    "- En cálculos y datos técnicos incluye una comprobación (unidades, orden de magnitud) y avisa qué debe confirmar con su guía o su profesor.\n" +
    "- En redacción entrega un borrador sólido y señala qué debe personalizar y revisar.\n" +
    "- Diagramas y dibujos: bloque de código con caracteres de caja continuos (─ │ ┌ ┐ └ ┘ ├ ┤ ▼ →), sin huecos ni guiones sueltos.\n"
  );
}
