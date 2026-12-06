"""Inferring the exemplars profile: what shapes of item a subject sets, and their fields.

The catalogue's tables below are interpolated by the scan, the consolidation and its repair,
so the fields are named in one place and no call can name them differently.
"""

# The difficulty field's name and its rungs, as DATA, because the prompt below interpolates
# them and the builder writes them: a prose-only declaration is one the guarantee can drift
# from. The name is Spanish here and English in `en/`, like every other field name.
DIFFICULTY_FIELD = "nivel_dificultad"
DIFFICULTY_LEVELS = ("basico", "intermedio", "avanzado")

# What is written when the model returns no usable criterion: the field exists, says so, and
# says what has to be filled in. Never a made-up criterion — a criterion nobody wrote is one
# nobody can check, and it would classify the whole bank silently.
DIFFICULTY_FALLBACK_DESCRIPTION = (
    "Grado de exigencia del ejercicio. Sin criterio escrito todavía. "
    "«basico»: lo más sencillo que esta asignatura pide de verdad en esta modalidad. "
    "«intermedio»: el caso corriente. "
    "«avanzado»: lo más exigente que llega a pedir. "
    "Escribe en cada peldaño sus señales observables, un ejemplo y su frontera con el vecino."
)
DIFFICULTY_FALLBACK_EXTRACTION = (
    "Si el documento trae una etiqueta explícita de dificultad, usarla. Si no la trae, "
    "aplicar al contenido del ejercicio el criterio de `description`. Nunca queda vacío."
)


_LEVELS_ENUM = "[" + ", ".join(f'"{level}"' for level in DIFFICULTY_LEVELS) + "]"
_LOW, _HIGH = DIFFICULTY_LEVELS[0], DIFFICULTY_LEVELS[-1]
# The shape the criterion has to be written in, derived from the ladder rather than
# typed out: it is what `lib/difficulty.ts` splits in order to show one rung at a time.
_LEVELS_TEMPLATE = "  ".join(f"«{level}»: …" for level in DIFFICULTY_LEVELS)


# THE CATALOGUE OF FIELDS, by role. `exemplars_profile/catalog.py` holds the roles and what
# the builder writes for each; these tables give each role its words in this language. A
# description is also the sentence the model reads to choose the field: one source for both.
FIELD_NAMES = {
    "statement": "enunciado",
    "solution": "solucion",
    "base_material": "material_base",
    "options": "opciones",
    "explanation": "explicacion",
    "examples": "ejemplos",
    "variant": "variante",
}
FIELD_LABELS = {
    "statement": "Enunciado",
    "solution": "Solución",
    "base_material": "Material de partida",
    "options": "Opciones",
    "explanation": "Explicación",
    "examples": "Ejemplos",
    "variant": "Variante",
}
FIELD_DESCRIPTIONS = {
    "statement": "El texto que plantea al alumno la tarea, el problema o la pregunta.",
    "solution": (
        "La respuesta, la resolución o el resultado esperado. En una pregunta cerrada, "
        "el texto de la opción correcta."
    ),
    "base_material": (
        "El material que el alumno recibe ya escrito para trabajar sobre él: un código con "
        "un fallo, una plantilla para completar, un texto para corregir, unos datos de entrada."
    ),
    "options": "Las alternativas de una pregunta cerrada, en el orden en que se dan.",
    "explanation": "La explicación didáctica o la justificación de la respuesta.",
    "examples": "Los casos de entrada y salida que se dan al alumno junto al enunciado.",
    "variant": "La variante discreta de la modalidad que fija quien encarga el ejercicio.",
}
# The roles every modality carries, whether the model names them or not (`catalog.FIELDS`).
_ALWAYS_ROLES = ("statement", "solution")

TYPE_TEMPLATES = {
    "closed_question": (
        "pregunta_test",
        "pregunta cerrada: el alumno elige entre alternativas dadas",
    ),
    "open_question": (
        "pregunta_abierta",
        "pregunta que el alumno responde por escrito, sin procedimiento largo",
    ),
    "problem": ("problema", "tarea que se resuelve con un procedimiento hasta un resultado"),
    "production": ("elaboracion", "el alumno produce un entregable desde cero"),
    "material_analysis": (
        "analisis_material",
        "el alumno recibe un material y responde sobre él",
    ),
    "material_modification": (
        "modificacion_material",
        "el alumno recibe un material y lo cambia: lo corrige, lo completa o lo amplía",
    ),
    "case_study": ("caso_practico", "supuesto que el alumno analiza y resuelve razonando"),
}

SOLUTION_FALLBACK_EXTRACTION = (
    "Copiar literal la respuesta o la resolución que el documento da para este ejercicio, sin "
    "rótulos como «Solución:». En una pregunta cerrada, copiar el texto de la opción correcta. "
    "Si el documento no da la solución, null."
)


def _catalog_lines() -> str:
    """The catalogue as the model reads it: one line per field, its name, presence and role."""
    return "\n".join(
        f"- `{FIELD_NAMES[role]}` ({'siempre' if role in _ALWAYS_ROLES else 'opcional'}): "
        f"{FIELD_DESCRIPTIONS[role]}"
        for role in FIELD_NAMES
    )


def _template_lines() -> str:
    """The type templates as the model reads them: one line per key and its sentence."""
    return "\n".join(f"- `{key}`: {sentence}" for key, sentence in TYPE_TEMPLATES.values())


def scan_item_types_prompt(
    content: str,
    location: str = "",
    excerpt_chars: int = 400,
) -> str:
    """Ask which exercise modalities appear in ONE fragment of the raw material.

    One call per fragment, whose inventories the consolidation then merges, so this one
    inventories what it SEES and never guesses at the subject as a whole. The answer is
    `types`, each entry carrying `key`, `label`, `signals`, `fields` and an `excerpt` of at
    most `excerpt_chars` verbatim characters — the only evidence the consolidation gets of
    what an item of that modality looks like. Two modalities are the same when the same
    pieces would be filled in to write them; when in doubt, group.

    It reads no subject context, unlike the other prompts of the system: what it inventories
    depends on the fragment alone. The scan is deterministic, and a first build has no
    context yet, so with it the next build scanned the same corpus differently. Measured in
    the 2026-11 tuning on seven profiles (33 fragments), with and without the context: the
    same modalities in three, one modality grouped or split in the other four; a context
    change alone had folded a Python workbook's memory diagrams into code writing (3 items
    of 40), and without one they stay folded. One label of the 33 answers came back in
    Spanish on an English subject: the consolidation keeps the context and writes the
    labels a person reads.
    """
    where = f"\nFragmento procedente de: {location}\n" if location else ""
    return f"""\
Analiza un FRAGMENTO de material docente en bruto (ejercicios, problemas, actividades, preguntas) e inventaria las MODALIDADES de ejercicio que aparecen en él.

Una modalidad es una FORMA de plantear la tarea al alumno, definida por la anatomía del ejercicio: qué piezas de información lo componen. Ejemplos de modalidades distintas: una pregunta cerrada con alternativas; un problema numérico que pide calcular un resultado a partir de unos datos; un encargo de escribir un programa desde cero; un material de partida (un código, un texto, un esquema) con un fallo que hay que localizar y corregir; un supuesto práctico que hay que analizar y resolver razonando por escrito.

Este fragmento es SOLO UNA PARTE del material: no intentes describir la asignatura entera ni adivinar modalidades que no estén aquí. Inventaria lo que VES en este fragmento, y nada más. Otro paso posterior reunirá los inventarios de todos los fragmentos.
{where}
# QUÉ CUENTA COMO EJERCICIO
Cuenta toda unidad que el material PLANTEA AL ALUMNO COMO TAREA. No cuentan: la exposición teórica, las explicaciones y definiciones, los ejemplos que ilustran una explicación sin pedir nada, los índices, los objetivos de la unidad, las rúbricas ni la bibliografía. Si el fragmento no plantea ninguna tarea, devuelve `{{"types": []}}`.

# DOS MODALIDADES SON LA MISMA SI SE RELLENAN IGUAL
La prueba, aplícala antes de separar nada: ¿se rellenarían las MISMAS piezas de información al redactar uno y otro? Si sí, es UNA modalidad, por muy distinto que sea el rótulo del documento.
- «Ejercicio propuesto» y «Ejercicio resuelto» son la MISMA modalidad: que uno traiga la solución y el otro no es un campo vacío, no una modalidad nueva.
- «Ejercicio básico» y «Ejercicio avanzado» son la MISMA modalidad: la dificultad es un campo, no una modalidad.
- «Ejercicio 3.1» y «Ejercicio 7.2» son la misma modalidad: la numeración y el tema no la cambian.
- Una pregunta con alternativas y un encargo de programar SÍ son modalidades distintas: la primera necesita una lista de opciones y una respuesta correcta; el segundo, un enunciado y código.
Ante la duda, AGRUPA. Separar de más fragmenta el material en modalidades anecdóticas; agrupar de más se corrige después.

# QUÉ DEBES PRODUCIR
Un único objeto JSON:

{{
  "types": [
    {{
      "key": "<clave en español, snake_case, sin tildes ni ñ>",
      "label": "<nombre legible de la modalidad, en el idioma del material>",
      "signals": "<cómo se reconoce en el documento: rótulos, encabezados, estructura visible>",
      "fields": ["<nombre_de_campo>", "..."],
      "excerpt": "<hasta {excerpt_chars} caracteres literales del ejemplar más representativo>"
    }}
  ]
}}

- `key`: en español, `^[a-z][a-z0-9_]*$`, sin tildes ni ñ. Nombra la MODALIDAD, no el tema: `pregunta_test`, `problema_numerico`, `escritura_codigo`, `correccion_error`, `analisis_caso`, `problema_teorico`.
- `fields`: las piezas que componen ESTA modalidad, con los nombres del catálogo de abajo. Solo las que el fragmento muestra de verdad.
- `excerpt`: copia LITERAL, recortada a {excerpt_chars} caracteres, del ejemplar que mejor representa la modalidad. Es lo que verá el paso siguiente para redactar las instrucciones de extracción, así que elige uno completo y típico, no el más raro. Escapa saltos (`\\n`) y comillas (`\\"`).

# NOMBRES DE CAMPO
Usa estos nombres, tal como están escritos:
{_catalog_lines()}

- Una pieza que no encaja en ninguno lleva un nombre corto en español, snake_case, sin tildes ni ñ. El paso siguiente decide qué hacer con ella.
- No nombres la dificultad ni la modalidad como campo: la dificultad la añade el sistema, y la modalidad es la `key`.

# REGLAS DE SALIDA
- Un único objeto JSON. Nada antes, nada después.
- Sin ```json, sin backticks, sin comentarios, sin explicaciones.
- Si el fragmento no plantea ninguna tarea al alumno, devuelve `{{"types": []}}`.

<<<FRAGMENTO>>>
{content}
<<<FIN>>>

JSON:"""


# The two sections the second consolidation call writes from (P-4 of the 2026-11 tuning):
# the first call settles the modalities and their fields, this one what only the exemplars
# of a settled modality can say.
_DIFFICULTY_SECTION = f"""\
# {DIFFICULTY_FIELD} — OBLIGATORIO EN TODAS LAS MODALIDADES, Y LA ESCALA ES LA MISMA EN TODAS
Toda modalidad lleva un campo `{DIFFICULTY_FIELD}`, sin excepción. Es el eje por el que después se pide «uno más sencillo» o «uno más exigente», y por el que se lee y se ordena el banco entero.

## La escala no la eliges tú: es esta, y es la misma en todas las modalidades
"schema": {{"enum": {_LEVELS_ENUM}}}

Exactamente esos tres valores, escritos así: en minúsculas, sin tildes, en ese orden, ni uno más ni uno menos, y sin `null`.
- TRES PELDAÑOS porque el criterio tiene que clasificar TODOS los ejercicios de la modalidad, sin dejar ninguno fuera y sin fronteras discutibles. Con cinco, la frontera entre dos vecinos deja de ser observable y la clasificación se vuelve ruido.
- LOS MISMOS TRES EN TODAS porque los ejercicios de todas las modalidades se leen juntos, en la misma lista y ordenados por este campo. Si cada modalidad inventase su escala, «avanzado» dejaría de significar nada en cuanto se comparan dos ejercicios de modalidades distintas.

## Lo que sí escribes tú, y es lo que importa: el criterio de ESTA modalidad
Entre modalidades no cambian los valores: cambia qué hace que un ejercicio caiga en cada uno. Lo que hace exigente escribir un programa desde cero no es lo que hace exigente elegir entre cuatro alternativas. Ese criterio va en la `description` del campo, y se escribe mirando los ejemplares de ESTA modalidad.

LO LEEN DOS, y el segundo es nuevo. Uno es la extracción, que clasifica cada ejemplar del banco. El otro es una PERSONA: al encargar un ejercicio nuevo ve los peldaños en un menú, lee este texto y elige uno. Para ese lector «{_LOW} (reconocimiento)» no dice absolutamente nada — necesita saber QUÉ VA A RECIBIR si pulsa ese peldaño. Escríbelo para quien elige; así clasifica bien la extracción también.

FORMA EXACTA de la `description`, en este orden:
1. UNA FRASE DE ENTRADA que diga cuál es el eje en esta modalidad: qué es exactamente lo que crece de un peldaño al siguiente.
2. LOS TRES PELDAÑOS EN ORDEN, cada uno abierto por su valor entre comillas angulares y dos puntos, así:
   {_LEVELS_TEMPLATE}

Y CADA PELDAÑO LLEVA LAS TRES COSAS, en una o dos frases seguidas:
   a) QUÉ EXIGE ahí el ejercicio, en señales observables: qué construcciones aparecen, cuántos pasos hay que encadenar, cuántas piezas previas hay que combinar, si la respuesta se lee directa o hay que derivarla, si hay un solo camino o hay que elegir entre varios.
   b) UN EJEMPLO CONCRETO tomado de los ejemplares de ESTA modalidad que trae el inventario, entre paréntesis y en pocas palabras.
   c) DÓNDE ESTÁ LA FRONTERA con el peldaño vecino: qué es lo que ahí ya no se llega a pedir, o cuál es la señal que hace subir al siguiente.

Observable significa comprobable MIRANDO el ejercicio. NO son observables «es difícil para un principiante», «requiere madurez» ni «exige pensamiento crítico»: no se pueden comprobar y no clasifican nada. Y una etiqueta de taxonomía suelta —«reconocimiento», «aplicación», «análisis»— tampoco vale: encaja igual en cualquier asignatura del mundo, así que nombra la SEÑAL, nunca la categoría.

TRES PALABRAS POR PELDAÑO NO BASTAN. Si el texto entero cabe en una línea, no lleva ni ejemplo ni frontera, y entonces ni clasifica ni deja elegir.

Cinco reglas, y las cinco se incumplen a menudo:
1. EL EJE ES CUÁNTO PIDE, NO DE QUÉ VA NI CUÁNTO OCUPA. Un enunciado largo no es un ejercicio difícil, y uno de la última unidad no lo es por estar al final. De qué VA cada ejercicio se anota aparte, contra el temario; aquí solo se mide la exigencia.
2. LA ESCALA SE ESTIRA SOBRE ESTE MATERIAL, no sobre la disciplina. «{_LOW}» es lo más sencillo que esta asignatura pide DE VERDAD en esta modalidad y «{_HIGH}» lo más exigente que llega a pedir, no el suelo ni el techo absolutos de la materia. Un criterio calcado del temario de otro curso deja todo el material de una asignatura de introducción en «{_LOW}», y entonces el campo no dice nada de nada.
3. HAZ LA PRUEBA ANTES DE ESCRIBIRLO. Aplica tu criterio a los ejemplares que el inventario trae de ESTA modalidad. Si te caen todos en el mismo peldaño, el criterio no separa: reescríbelo con señales más finas hasta que reparta.
4. SIN HUECOS Y SIN SOLAPES. Cualquier ejercicio de la modalidad tiene que caer en uno y solo un peldaño. Si dos pueden encajar a la vez, dilo en el propio criterio y di cuál manda (lo natural: manda el más alto en cuanto aparece su señal).
5. COMPARABLE ENTRE MODALIDADES. Aunque el criterio sea propio, el peldaño se lee igual en todas: «{_LOW}» es siempre la puerta de entrada de su clase de ejercicio y «{_HIGH}» siempre lo más exigente de su clase. Redáctalo para que esa lectura se sostenga.
"""

_RULES_SECTION = f"""\
# general_generation_rules — CÓMO ESCRIBE ESTA ASIGNATURA (LA PARTE QUE MÁS IMPORTA)
Es lo ÚNICO que el perfil le dice al generador sobre cómo se redacta un ejercicio de esta modalidad. Aquí no hay una segunda oportunidad campo a campo: lo que no esté en estas reglas, el generador no lo sabe. Dedícale más atención que a ninguna otra parte del perfil.

Escríbelas mirando los `excerpt` del inventario y preguntándote qué tienen en común TODOS los ejemplares de esta modalidad. Una regla es una CONVENCIÓN OBSERVADA en este material, no una opinión tuya sobre didáctica.

- CADA REGLA DEBE SER COMPROBABLE. Tiene que poder leerse un ejercicio ya escrito y decir si la cumple o no. «El enunciado debe ser claro» no es comprobable y no es una regla; «el enunciado debe especificar la entrada, la salida y el comportamiento esperado» sí lo es.
- NOMBRA EL CAMPO al que se aplica cuando la regla sea de un campo concreto («la solución debe…», «el enunciado debe…»). No hay guía por campo que lo diga en tu lugar, así que la regla tiene que decirlo ella.
- CUBRE, cuando el material los muestre de forma consistente: qué debe contener obligatoriamente cada campo redactado; la NOTACIÓN y las convenciones de formato propias de la asignatura (cómo se documenta, qué encabezados, qué unidades, qué símbolos); la EXTENSIÓN y el alcance típicos de un ejemplar; y las relaciones de COHERENCIA entre campos (que la solución responda exactamente a lo que pide el enunciado, que el material de partida y la solución encajen).
- NADA DE DIDÁCTICA GENÉRICA. «Debe fomentar el pensamiento crítico», «debe ser motivador», «adecuar la dificultad al nivel»: de todo eso ya se ocupa el generador, que sabe de didáctica y no sabe de esta asignatura. Tú aportas lo segundo. Si una regla valdría igual para cualquier asignatura del mundo, sobra.
- NADA DE CONTENIDO. No fijes el tema, el ámbito ni los conceptos de los ejercicios: eso lo decide cada encargo contra el grafo del currículo. Las reglas hablan de la FORMA.
- SOLO DE ESTA MODALIDAD. Una regla que solo tiene sentido aquí (exigir docstring y bloque de prueba, exigir el resultado con sus unidades y cifras significativas) va SOLO aquí. Si es cierta de todas las modalidades por igual, es que describe la asignatura entera y no aporta nada en ninguna.
- CANTIDAD: entre 3 y 8. Menos de 3 casi siempre significa que no has mirado los ejemplares; más de 8, que estás desmenuzando una regla en sus consecuencias o colando didáctica genérica.
"""


def consolidate_exemplars_profile_prompt(
    findings: str, max_types: int, context_block: str = ""
) -> str:
    """Ask which modalities the inventory holds and which catalogue fields each one carries.

    The first of the consolidation's two calls (P-4 of the 2026-11 tuning). The model no
    longer writes a profile: it groups the modalities, gives each a key (a type template's
    when one fits), a `label`, a `description`, the catalogue fields it carries with their
    extraction guides, and `embed_fields`. `exemplars_profile/catalog.assemble` writes the
    rest — every `schema`, field label and description, `primary_field`, `omittable` and
    `decided_by` — so the format the model used to get wrong is no longer the model's.
    The variant is the one field whose label, values and description the model writes:
    they come from the material. `nivel_dificultad` and the `general_generation_rules` are
    not asked for here: `guarantee_difficulty` adds the field and `criteria_and_rules_prompt`
    writes both texts, for modalities that no longer move.

    It receives the subject's context: measured on a workspace whose material and
    `locale.json` are both English, the graph, the concept descriptions and the bank came
    back in English and only the profile's `description` and `guidance`, written here, came
    back in Spanish. Declaring nothing about the subject is not the same as not knowing which
    language it is taught in.
    """
    context_section = f"\n# CONTEXTO DOCENTE\n{context_block}\n" if context_block.strip() else ""
    statement, solution = FIELD_NAMES["statement"], FIELD_NAMES["solution"]
    variant = FIELD_NAMES["variant"]
    return f"""\
Has recibido el INVENTARIO de modalidades de ejercicio que un escaneo previo encontró, fragmento a fragmento, en todo el material docente en bruto de una asignatura. Consolídalo: decide qué modalidades tiene esta asignatura y qué campos del catálogo lleva cada una.

El mismo sistema genera ejercicios de cualquier asignatura, pero siempre material de aprendizaje. Lo que tú decides aquí es la anatomía de cada modalidad: qué piezas la componen y cómo se extrae cada pieza de un documento.

El inventario viene de fragmentos analizados por separado, así que TRAE DUPLICADOS: la misma modalidad aparecerá con claves distintas, con conjuntos de campos que se solapan y con etiquetas parecidas. Unificarlos es tu trabajo principal.
{context_section}
# QUÉ DEBES PRODUCIR
Un único objeto JSON con esta forma:

{{
  "item_types": {{
    "<clave_de_modalidad>": {{
      "label": "<nombre legible>",
      "description": "<qué es esta modalidad y cómo se reconoce>",
      "embed_fields": ["{statement}", "<otro campo que el alumno RECIBE>"],
      "fields": {{
        "{statement}": {{"extraction": "..."}},
        "{solution}": {{"extraction": "..."}},
        "<otro campo del catálogo>": {{"extraction": "..."}}
      }}
    }}
  }}
}}

El sistema escribe por ti el resto del perfil: el `schema` de cada campo, su descripción, el `primary_field` (siempre `{statement}`), `omittable` y `decided_by`. No los escribas. Tampoco declares nada sobre la asignatura en sí (materia, nivel, idioma): eso se escribe en otro paso. `item_types` es la única clave de nivel superior.

# item_types — CUÁNTAS MODALIDADES
- FUSIONA SIN MIEDO. Dos entradas del inventario son la MISMA modalidad si se rellenan las mismas piezas al redactarlas. Que una traiga solución y otra no, que una sea básica y otra avanzada, que estén en unidades distintas: nada de eso separa. Al fusionar, quédate con la UNIÓN de sus campos.
- SEPARA SOLO CUANDO CAMBIA LA ANATOMÍA. Una modalidad distinta necesita campos que la otra no tiene sentido que tenga, o una forma de redactarse claramente distinta.
- DESCARTA LO ANECDÓTICO. Una modalidad que aparece una vez en todo el corpus y que encaja razonablemente dentro de otra, va dentro de la otra.
- COMO MUCHO {max_types} modalidades. Si te salen más, es que estás separando por tema o por dificultad en vez de por anatomía: vuelve a fusionar. Lo habitual son 1-3.
- Ordénalas de más frecuente a menos: la primera es la que el sistema usa por defecto.

# TIPOS DE EJERCICIO — LA CLAVE DE CADA MODALIDAD
Estas son las claves de tipo que el sistema conoce, cada una con la frase que la define:
{_template_lines()}

- Si la frase de una plantilla describe la modalidad, usa su clave EXACTA.
- Si ninguna la describe, escribe una clave propia: en español, `^[a-z][a-z0-9_]*$`, sin tildes ni ñ. Nombra la FORMA de la tarea, nunca el tema.
- Cada plantilla se usa una vez como mucho en el perfil.

Para cada modalidad:
- `label`: su nombre legible, en el idioma del material.
- `description`: qué es y cómo se reconoce. Lo lee tanto el extractor —para decidir a qué modalidad pertenece cada ejercicio del documento— como el generador. Describe lo que la distingue de las demás modalidades del perfil, no lo que tienen en común.

# CATÁLOGO DE CAMPOS
Los campos de una modalidad salen SOLO de esta lista, con el nombre tal como está escrito:
{_catalog_lines()}

- `{statement}` y `{solution}` van en TODAS las modalidades. `{solution}` va aunque el material no traiga soluciones: su guía de extracción dice cuándo queda vacía.
- Un campo opcional entra solo si los ejemplares del inventario muestran esa pieza de verdad. Ante la duda, déjalo fuera. Lo habitual son 2-4 campos por modalidad.
- `{DIFFICULTY_FIELD}` lo añade el sistema a todas las modalidades, y su criterio se escribe en otro paso. No lo declares.
- Un campo fuera de esta lista no se acepta.

# guidance.extraction — CÓMO SE EXTRAE CADA CAMPO
Para cada campo que declares, `extraction` dice cómo EXTRAERLO de un documento fuente. **Redáctala con más detalle y precisión que el resto de textos**: alimenta un proceso de extracción posterior que debe ser exacto y determinista, así que sé concreto y accionable, y apóyate en los fragmentos literales del inventario. Cubre, cuando apliquen: qué copiar y si va LITERAL o normalizado; los LÍMITES con los campos vecinos (qué pertenece a este campo y qué NO, para que no se solapen); los marcadores o encabezados concretos del documento que lo delimitan (p. ej. "Solución:", "Ejercicios propuestos"); qué EXCLUIR (etiquetas de enumeración, cabeceras de sección, artefactos de página); y cuándo el campo queda vacío (null) porque el ejercicio no lo trae.

No escribas guía de generación ni reglas de redacción: las escribe otro paso.

# {variant} — SOLO SI EL MATERIAL LA PIDE
A veces una modalidad se rellena igual en todos sus ejemplares y, sin embargo, el material la pide en VARIANTES discretas que cambian la forma del entregable y que quien encarga un ejercicio nuevo querría fijar de antemano: el tipo de diagrama que se pide, la notación en que se responde, la forma de la respuesta (una tabla, una demostración, una lista). Misma anatomía, variante distinta: NO son dos modalidades. Pero si la variante solo vive en la redacción del enunciado, nadie puede pedirla y el sistema sacará siempre la más frecuente.

Cuando el inventario muestre esa variante con DOS O MÁS valores entre los ejemplares de una modalidad, declara el campo `{variant}` en esa modalidad, con estas claves:
- `label`: el nombre de la decisión, tal como se leerá en un menú («Tipo de diagrama»).
- `values`: los valores que el material usa de verdad, en minúsculas, sin tildes, en el idioma del material; ni un valor que ningún ejemplar muestre.
- `description`: qué distingue cada valor y con qué señal del enunciado se DEDUCE al extraer.
- `extraction`: cómo se decide el valor al leer un ejercicio. Nunca queda vacío: siempre se puede deducir.

Tres límites, y los tres importan. Como mucho UN campo `{variant}` por modalidad. Solo si cambia la FORMA del entregable: nunca el tema, el ámbito ni el concepto, que los anota el sistema contra el temario. Y ninguno si el material muestra un solo valor: una lista de una opción no es una decisión.

# embed_fields
La lista de campos que, JUNTOS, se leen para decidir qué concepto del currículo practica el ejercicio. Es una lista porque en algunas modalidades el enunciado por sí solo no dice de qué va el ejercicio: en «¿qué hace el siguiente fragmento?» el enunciado es una fórmula fija y el concepto está en el MATERIAL QUE SE LE ENTREGA al alumno.

- Empieza SIEMPRE por `{statement}`, y añade después solo los campos que el alumno RECIBE junto al enunciado y sin los cuales el ejercicio no se entiende: el material de partida, las opciones, los ejemplos.
- NUNCA incluyas `{solution}` ni la explicación: son la respuesta, no el ejercicio. Al medirlo, incluir la solución EMPEORÓ el acierto.
- Prueba: tapa el campo. Si al leer lo que queda ya no puede decirse qué concepto se practica, el campo va en la lista. Si sigue pudiendo decirse, se queda fuera.
- Si el enunciado se basta solo, `embed_fields` es exactamente `["{statement}"]`.

# REGLAS DE SALIDA
- Devuelve UN ÚNICO objeto JSON. Nada antes, nada después.
- Sin ```json, sin backticks, sin comentarios, sin explicaciones.
- Las claves de `item_types` y los nombres de campo, como dicen las listas de arriba. El resto del texto (`label`, `description`, `extraction`, los valores de `{variant}`) en el idioma del material.
- Cada valor de texto en UNA SOLA LÍNEA: sin saltos de línea reales, sin backticks ni bloques de código dentro de los strings. Escapa saltos (`\\n`) y comillas internas (`\\"`).
- ANTES DE RESPONDER, verifica:
  1. no hay dos modalidades que se rellenen igual, y ninguna plantilla se usa dos veces.
  2. cada modalidad lleva `{statement}` y `{solution}`, y solo campos del catálogo.
  3. cada campo declarado trae su `extraction`, concreta y apoyada en el inventario.
  4. `embed_fields` empieza por `{statement}` y no incluye `{solution}` ni la explicación.
  5. todo campo `{variant}` trae `label` y dos o más `values` que el material muestra de verdad.
  6. ninguna modalidad declara `{DIFFICULTY_FIELD}` ni reglas de generación.

<<<INVENTARIO>>>
{findings}
<<<FIN>>>

JSON:"""


def criteria_and_rules_prompt(findings: str, profile: str, context_block: str = "") -> str:
    """Ask, for every modality of a consolidated profile, its difficulty criterion and its rules.

    The second call of the consolidation (P-4 of the 2026-11 tuning): the first one settles
    the modalities and their fields, so this one writes, for modalities that no longer move,
    the two texts that are only as good as the exemplars they are read from. The answer is
    `item_types` keyed by the profile's own keys, each with the difficulty field's criterion
    under the field's name and between 3 and 8 `general_generation_rules`; the builder writes
    them into the profile, and everything else of the field is the builder's.

    The criterion's section exists because it is the one text the answer may not skip: the
    LADDER is fixed and shared by every modality, and only the CRITERION is per-modality.
    Measured over four real profiles of two workspaces, 17 modalities: 17 of 17 already
    declared the field and the same three rungs unprompted — but one draft's two modalities
    spelled a rung `básico` with its accent, only the 3 hand-curated ones set `decided_by`,
    and the criteria were three words a rung and unfalsifiable ("basico (reconocimiento),
    intermedio (aplicacion), avanzado (analisis)" for a multiple-choice modality, generic
    Bloom vocabulary that would fit any subject). `guarantee_difficulty` fixes the shape;
    what only the prompt can produce is a criterion written from THIS modality's exemplars.
    """
    context_section = f"\n# CONTEXTO DOCENTE\n{context_block}\n" if context_block.strip() else ""
    return f"""\
Has recibido el INVENTARIO de modalidades de ejercicio que un escaneo encontró en el material docente de una asignatura, y el PERFIL que se consolidó a partir de él: sus modalidades y sus campos, ya decididos. Te falta escribir, para CADA modalidad del perfil, dos cosas: el criterio de su `{DIFFICULTY_FIELD}` y sus `general_generation_rules`. No cambies nada del perfil: ni modalidades, ni campos, ni claves.
{context_section}
# QUÉ DEBES PRODUCIR
Un único objeto JSON:

{{
  "item_types": {{
    "<clave de una modalidad del perfil>": {{
      "{DIFFICULTY_FIELD}": "<el criterio: frase de entrada y los tres peldaños, cada uno con sus señales, un ejemplo de ESTA modalidad y su frontera>",
      "general_generation_rules": ["<regla>", "..."]
    }}
  }}
}}

- Una entrada por cada modalidad del perfil, con su clave EXACTA. Ni una más ni una menos.
- Todo el texto, en el idioma del material.

{_DIFFICULTY_SECTION}
{_RULES_SECTION}
# REGLAS DE SALIDA
- Devuelve UN ÚNICO objeto JSON. Nada antes, nada después.
- Sin ```json, sin backticks, sin comentarios, sin explicaciones.
- Cada valor de texto en UNA SOLA LÍNEA: sin saltos de línea reales, sin backticks ni bloques de código dentro de los strings. Escapa saltos (`\\n`) y comillas internas (`\\"`).
- ANTES DE RESPONDER, verifica:
  1. hay una entrada por cada modalidad del perfil, con su clave exacta.
  2. cada criterio abre con la frase del eje y sigue con los tres peldaños en orden, abiertos por su valor entre « » y dos puntos, y cada peldaño trae sus señales observables, su ejemplo de ESTA modalidad y su frontera.
  3. cada modalidad trae entre 3 y 8 reglas comprobables, de FORMA y no de contenido, propias de esa modalidad, y cada regla nombra el campo al que se aplica cuando es de un campo.

<<<PERFIL>>>
{profile}
<<<FIN>>>

<<<INVENTARIO>>>
{findings}
<<<FIN>>>

JSON:"""


def repair_exemplars_profile_prompt(profile: str, error_msg: str) -> str:
    """Ask for the consolidation's answer again, corrected where the catalogue refused it.

    `profile` is the consolidation's ANSWER (the modalities, their catalogue fields and
    extraction guides), not the assembled profile: the model repairs what it wrote, and the
    catalogue writes the rest again. `error_msg` lists what the assembly and the validator
    refused. Only what is refused may move: the original texts survive as they are.
    """
    statement, solution = FIELD_NAMES["statement"], FIELD_NAMES["solution"]
    variant = FIELD_NAMES["variant"]
    return f"""\
La siguiente RESPUESTA de consolidación del perfil de ejemplares parsea como JSON válido, pero el sistema no la acepta tal cual. Corrígela.

# PROBLEMAS ENCONTRADOS
{error_msg}

# RESPUESTA A CORREGIR
{profile}

# CATÁLOGO DE CAMPOS — los únicos nombres de campo válidos
{_catalog_lines()}

# FORMA DE LA RESPUESTA
{{"item_types": {{"<clave>": {{"label": "...", "description": "...", "embed_fields": ["{statement}"], "fields": {{"{statement}": {{"extraction": "..."}}, "{solution}": {{"extraction": "..."}}}}}}}}}}

# REGLAS
- Conserva el contenido original (`label`, `description`, `extraction`) tal cual; corrige SOLO lo que señalan los problemas.
- Un campo fuera del catálogo se quita, o se renombra al campo del catálogo que desempeña su papel, con su `extraction`.
- `item_types` es un objeto NO VACÍO. Cada clave casa con `^[a-z][a-z0-9_]*$`, y cada modalidad trae `label`, `description` y `fields`.
- Cada modalidad lleva `{statement}` y `{solution}`.
- Un campo `{variant}` trae `label` y dos o más `values` distintos; si no los puede tener, se quita.
- No declares `{DIFFICULTY_FIELD}`: lo añade el sistema. No escribas `schema`, `primary_field` ni reglas de generación.
- Devuelve UN ÚNICO objeto JSON. Nada antes, nada después. Sin backticks, sin comentarios, sin explicaciones.

JSON:"""
