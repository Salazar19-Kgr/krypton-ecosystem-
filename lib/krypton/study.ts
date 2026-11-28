// Filtro rápido (sin IA) para decidir si vale la pena consultar a la IA: solo mensajes con alguna señal de estudio.
const SIGNAL =
  /\b(universidad|universitari[oa]s?|carrera|facultad|semestre|trimestre|pensum|catedra|asignatura|parcial|examen|tesis|trabajo de grado|trabajo final|trabajo practico|monografia|pasantia|tarea|taller|ensayo|exposicion|materia|profesor|profesora|ejercicios?|presentacion|proyecto|informe|laboratorio|investigacion)\b/;

export function maybeStudy(message: string): boolean {
  const n = message
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  return SIGNAL.test(n);
}
