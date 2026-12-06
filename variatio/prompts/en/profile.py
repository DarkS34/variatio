"""Inferring the exemplars profile: what shapes of item a subject sets, and their fields.

The catalogue's tables below are interpolated by the scan, the consolidation and its repair,
so the fields are named in one place and no call can name them differently.
"""

# The difficulty field's name and its rungs, as DATA, because the prompt below interpolates
# them and the builder writes them: a prose-only declaration is one the guarantee can drift
# from. The name is English here and Spanish in `es/`, like every other field name.
DIFFICULTY_FIELD = "difficulty_level"
DIFFICULTY_LEVELS = ("basic", "intermediate", "advanced")

# What is written when the model returns no usable criterion: the field exists, says so, and
# says what has to be filled in. Never a made-up criterion — a criterion nobody wrote is one
# nobody can check, and it would classify the whole bank silently.
DIFFICULTY_FALLBACK_DESCRIPTION = (
    "How demanding the exercise is. No criterion written yet. "
    "«basic»: the simplest thing this course actually sets in this modality. "
    "«intermediate»: the ordinary case. "
    "«advanced»: the most demanding it ever sets. "
    "Write on each rung its observable signals, an example and its border with the neighbour."
)
DIFFICULTY_FALLBACK_EXTRACTION = (
    "If the document brings an explicit difficulty label, use that one. If it does not, "
    "apply the criterion in `description` to the exercise's content. It is never left empty."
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
    "statement": "statement",
    "solution": "solution",
    "base_material": "base_material",
    "options": "options",
    "explanation": "explanation",
    "examples": "examples",
    "variant": "variant",
}
FIELD_LABELS = {
    "statement": "Statement",
    "solution": "Solution",
    "base_material": "Starting material",
    "options": "Options",
    "explanation": "Explanation",
    "examples": "Examples",
    "variant": "Variant",
}
FIELD_DESCRIPTIONS = {
    "statement": "The text that sets the student the task, the problem or the question.",
    "solution": (
        "The expected answer, resolution or result. In a closed question, the text of the "
        "correct option."
    ),
    "base_material": (
        "The material the student receives already written, to work on: code with a mistake, "
        "a template to complete, a text to correct, some input data."
    ),
    "options": "The alternatives of a closed question, in the order they are given.",
    "explanation": "The didactic explanation or the justification of the answer.",
    "examples": "The input and output cases given to the student with the statement.",
    "variant": "The discrete variant of the modality that whoever commissions the exercise pins.",
}
# The roles every modality carries, whether the model names them or not (`catalog.FIELDS`).
_ALWAYS_ROLES = ("statement", "solution")

TYPE_TEMPLATES = {
    "closed_question": (
        "multiple_choice",
        "closed question: the student chooses among given alternatives",
    ),
    "open_question": (
        "open_question",
        "question the student answers in writing, with no long procedure",
    ),
    "problem": ("problem", "task solved with a procedure up to a result"),
    "production": ("production", "the student produces a deliverable from scratch"),
    "material_analysis": (
        "material_analysis",
        "the student receives some material and answers about it",
    ),
    "material_modification": (
        "material_modification",
        "the student receives some material and changes it: corrects, completes or extends it",
    ),
    "case_study": ("case_study", "scenario the student analyses and solves by reasoning"),
}

SOLUTION_FALLBACK_EXTRACTION = (
    "Copy verbatim the answer or the resolution the document gives for this exercise, without "
    "labels such as «Solution:». In a closed question, copy the text of the correct option. "
    "If the document gives no solution, null."
)


def _catalog_lines() -> str:
    """The catalogue as the model reads it: one line per field, its name, presence and role."""
    return "\n".join(
        f"- `{FIELD_NAMES[role]}` ({'always' if role in _ALWAYS_ROLES else 'optional'}): "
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
    where = f"\nFragment taken from: {location}\n" if location else ""
    return f"""\
Analyse a FRAGMENT of raw teaching material (exercises, problems, activities, questions) and inventory the exercise MODALITIES that appear in it.

A modality is a WAY of setting the student the task, defined by the exercise's anatomy: which pieces of information make it up. Examples of different modalities: a closed question with alternatives; a numerical problem asking for a result computed from given data; a commission to write a program from scratch; a piece of starting material (code, a text, a schematic) with a mistake to locate and correct; a practical case to analyse and solve with written reasoning.

This fragment is ONLY ONE PART of the material: do not try to describe the whole course and do not guess modalities that are not here. Inventory what you SEE in this fragment, and nothing else. A later step will gather the inventories of all the fragments.
{where}
# WHAT COUNTS AS AN EXERCISE
Any unit the material SETS THE STUDENT AS A TASK counts. These do not count: theoretical exposition, explanations and definitions, examples that illustrate an explanation without asking anything, tables of contents, unit objectives, rubrics and bibliography. If the fragment sets no task, return `{{"types": []}}`.

# TWO MODALITIES ARE THE SAME IF THEY ARE FILLED IN THE SAME WAY
The test, apply it before separating anything: would the SAME pieces of information be filled in when writing one and the other? If so, it is ONE modality, however different the document's label is.
- «Proposed exercise» and «Worked exercise» are the SAME modality: one carrying the solution and the other not is an empty field, not a new modality.
- «Basic exercise» and «Advanced exercise» are the SAME modality: difficulty is a field, not a modality.
- «Exercise 3.1» and «Exercise 7.2» are the same modality: numbering and topic do not change it.
- A question with alternatives and a commission to program ARE different modalities: the first needs a list of options and a correct answer; the second, a statement and code.
When in doubt, GROUP. Over-separating fragments the material into anecdotal modalities; over-grouping is corrected afterwards.

# WHAT YOU MUST PRODUCE
A single JSON object:

{{
  "types": [
    {{
      "key": "<key in english, snake_case, ascii>",
      "label": "<readable name of the modality, in the language of the material>",
      "signals": "<how it is recognised in the document: labels, headings, visible structure>",
      "fields": ["<field_name>", "..."],
      "excerpt": "<up to {excerpt_chars} literal characters of the most representative specimen>"
    }}
  ]
}}

- `key`: in English, `^[a-z][a-z0-9_]*$`, ASCII only. It names the MODALITY, not the topic: `multiple_choice`, `numerical_problem`, `write_code`, `fix_error`, `case_analysis`, `theory_problem`.
- `fields`: the pieces that make up THIS modality, with the catalogue names below. Only the ones the fragment genuinely shows.
- `excerpt`: a LITERAL copy, trimmed to {excerpt_chars} characters, of the specimen that best represents the modality. It is what the next step will see in order to write the extraction instructions, so choose a complete and typical one, not the strangest. Escape line breaks (`\\n`) and quotes (`\\"`).

# FIELD NAMES
Use these names, exactly as written:
{_catalog_lines()}

- A piece that fits none of them gets a short name in English, snake_case, ASCII only. The next step decides what to do with it.
- Do not name the difficulty or the modality as a field: the system adds the difficulty, and the modality is the `key`.

# OUTPUT RULES
- A single JSON object. Nothing before, nothing after.
- No ```json, no backticks, no comments, no explanations.
- If the fragment sets the student no task, return `{{"types": []}}`.

<<<FRAGMENT>>>
{content}
<<<END>>>

JSON:"""


# The two sections the second consolidation call writes from (P-4 of the 2026-11 tuning):
# the first call settles the modalities and their fields, this one what only the exemplars
# of a settled modality can say.
_DIFFICULTY_SECTION = f"""\
# {DIFFICULTY_FIELD} — MANDATORY IN EVERY MODALITY, AND THE LADDER IS THE SAME IN ALL OF THEM
Every modality carries a `{DIFFICULTY_FIELD}` field, without exception. It is the axis a later request turns («an easier one», «a more demanding one»), and the axis the whole bank is read and sorted along.

## The ladder is not yours to choose: it is this one, and it is the same in every modality
"schema": {{"enum": {_LEVELS_ENUM}}}

Exactly those three values, written exactly like that: lowercase, no accents, in that order, not one more and not one fewer, and no `null`.
- THREE RUNGS because the criterion has to classify ALL the exercises of the modality, leaving none out and with no arguable boundaries. With five, the boundary between two neighbours stops being observable and the classification becomes noise.
- THE SAME THREE IN ALL OF THEM because exercises of every modality are read together, in one list and sorted by this field. If each modality invented its own ladder, «{_HIGH}» would stop meaning anything the moment two exercises of different modalities are compared.

## What you DO write, and it is what matters: the criterion of THIS modality
Between modalities the values do not change: what changes is what makes an exercise fall on each one. What makes writing a program from scratch demanding is not what makes choosing between four alternatives demanding. That criterion goes in the field's `description`, and it is written looking at THIS modality's exemplars.

TWO READERS, AND THE SECOND ONE IS NEW. One is the extraction, which classifies every exemplar of the bank. The other is a PERSON: commissioning a new exercise, they see the rungs in a menu, read this text and pick one. To that reader «{_LOW} (recognition)» says nothing at all — what they need is to know WHAT THEY WILL GET if they press that rung. Write it for whoever chooses, and the extraction will classify well too.

EXACT SHAPE of the `description`, in this order:
1. ONE OPENING SENTENCE saying what the axis is in this modality: what exactly grows from one rung to the next.
2. THE THREE RUNGS IN ORDER, each opened by its value between angle quotes and a colon, like this:
   {_LEVELS_TEMPLATE}

AND EVERY RUNG CARRIES THE THREE THINGS, in one or two consecutive sentences:
   a) WHAT IT DEMANDS there, in observable signals: which constructs appear, how many steps have to be chained, how many prior pieces have to be combined, whether the answer is read off directly or has to be derived, whether there is a single route or a choice between several.
   b) A CONCRETE EXAMPLE taken from THIS modality's exemplars in the inventory, in brackets and in a few words.
   c) WHERE THE BORDER IS with the neighbouring rung: what is no longer asked for there, or which signal is the one that moves it up.

Observable means checkable BY LOOKING at the exercise. NOT observable: «it is hard for a beginner», «it requires maturity», «it demands critical thinking» — they cannot be checked and they classify nothing. And a bare taxonomy label — «recognition», «application», «analysis» — will not do either: it fits any course on earth equally, so name the SIGNAL, never the category.

THREE WORDS PER RUNG ARE NOT ENOUGH. If the whole text fits on one line it carries neither example nor border, and then it neither classifies nor lets anybody choose.

Five rules, and all five are broken often:
1. THE AXIS IS HOW MUCH IT ASKS, NOT WHAT IT IS ABOUT NOR HOW LONG IT IS. A long statement is not a hard exercise, and one from the last unit is not hard for being at the end. What each exercise is ABOUT is recorded elsewhere, against the syllabus; here only the demand is measured.
2. THE LADDER IS STRETCHED OVER THIS MATERIAL, not over the discipline. «{_LOW}» is the simplest thing this course ACTUALLY sets in this modality and «{_HIGH}» the most demanding it ever sets, not the absolute floor and ceiling of the subject. A criterion copied from another course's syllabus leaves all the material of an introductory course on «{_LOW}», and then the field says nothing at all.
3. RUN THE TEST BEFORE WRITING IT. Apply your criterion to the exemplars the inventory brings for THIS modality. If they all fall on the same rung, the criterion does not separate: rewrite it with finer signals until it spreads them.
4. NO GAPS AND NO OVERLAPS. Any exercise of the modality has to fall on one and only one rung. If two can fit at once, say so in the criterion itself and say which one wins (the natural one: the higher wins as soon as its signal appears).
5. COMPARABLE ACROSS MODALITIES. Even though the criterion is its own, the rung reads the same in all of them: «{_LOW}» is always the way into its kind of exercise and «{_HIGH}» always the most demanding of its kind. Write it so that reading holds.
"""

_RULES_SECTION = f"""\
# general_generation_rules — HOW THIS COURSE WRITES (THE PART THAT MATTERS MOST)
It is the ONLY thing the profile tells the generator about how an exercise of this modality is written. There is no second chance field by field here: whatever is not in these rules, the generator does not know. Give it more attention than any other part of the profile.

Write them looking at the inventory's `excerpt`s and asking yourself what ALL the specimens of this modality have in common. A rule is a CONVENTION OBSERVED in this material, not an opinion of yours about didactics.

- EVERY RULE MUST BE CHECKABLE. It has to be possible to read an already-written exercise and say whether it complies. «The statement must be clear» is not checkable and is not a rule; «the statement must specify the input, the output and the expected behaviour» is.
- NAME THE FIELD it applies to when the rule is about a particular field («the solution must…», «the statement must…»). There is no per-field guidance to say it for you, so the rule has to say it itself.
- COVER, when the material shows them consistently: what each written field must obligatorily contain; the NOTATION and formatting conventions particular to the course (how things are documented, which headings, which units, which symbols); the typical LENGTH and scope of a specimen; and the CONSISTENCY relations between fields (that the solution answers exactly what the statement asks, that the starting material and the solution fit together).
- NO GENERIC DIDACTICS. «It must foster critical thinking», «it must be motivating», «fit the difficulty to the level»: the generator already takes care of all that, since it knows about didactics and knows nothing about this course. You contribute the second. If a rule would hold equally for any course in the world, it does not belong.
- NO CONTENT. Do not fix the topic, the setting or the concepts of the exercises: each commission decides that against the curriculum graph. The rules talk about FORM.
- ONLY ABOUT THIS MODALITY. A rule that only makes sense here (requiring a docstring and a test block, requiring the result with its units and significant figures) goes ONLY here. If it is true of all the modalities equally, then it describes the whole course and contributes nothing in any of them.
- QUANTITY: between 3 and 8. Fewer than 3 nearly always means you have not looked at the specimens; more than 8, that you are breaking one rule into its consequences or slipping in generic didactics.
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
    they come from the material. `difficulty_level` and the `general_generation_rules` are
    not asked for here: `guarantee_difficulty` adds the field and `criteria_and_rules_prompt`
    writes both texts, for modalities that no longer move.

    It receives the subject's context: measured on a workspace whose material and
    `locale.json` are both English, the graph, the concept descriptions and the bank came
    back in English and only the profile's `description` and `guidance`, written here, came
    back in Spanish. Declaring nothing about the subject is not the same as not knowing which
    language it is taught in.
    """
    context_section = f"\n# TEACHING CONTEXT\n{context_block}\n" if context_block.strip() else ""
    statement, solution = FIELD_NAMES["statement"], FIELD_NAMES["solution"]
    variant = FIELD_NAMES["variant"]
    return f"""\
You have received the INVENTORY of exercise modalities that a previous scan found, fragment by fragment, in all the raw teaching material of a course. Consolidate it: decide which modalities this course has and which catalogue fields each one carries.

The same system generates exercises for any course, but always learning material. What you decide here is the anatomy of each modality: which pieces make it up and how each piece is extracted from a document.

The inventory comes from fragments analysed separately, so it BRINGS DUPLICATES: the same modality will appear with different keys, with overlapping field sets and with similar labels. Unifying them is your main job.
{context_section}
# WHAT YOU MUST PRODUCE
A single JSON object with this shape:

{{
  "item_types": {{
    "<modality_key>": {{
      "label": "<readable name>",
      "description": "<what this modality is and how it is recognised>",
      "embed_fields": ["{statement}", "<another field the student RECEIVES>"],
      "fields": {{
        "{statement}": {{"extraction": "..."}},
        "{solution}": {{"extraction": "..."}},
        "<another catalogue field>": {{"extraction": "..."}}
      }}
    }}
  }}
}}

The system writes the rest of the profile for you: each field's `schema`, its description, the `primary_field` (always `{statement}`), `omittable` and `decided_by`. Do not write them. Do not declare anything about the course itself either (subject, level, language): that is written in another step. `item_types` is the only top-level key.

# item_types — HOW MANY MODALITIES
- MERGE WITHOUT FEAR. Two inventory entries are the SAME modality if the same pieces are filled in when writing them. One carrying a solution and the other not, one being basic and the other advanced, their being in different units: none of that separates them. When merging, keep the UNION of their fields.
- SEPARATE ONLY WHEN THE ANATOMY CHANGES. A different modality needs fields the other has no business having, or a clearly different way of being written.
- DISCARD THE ANECDOTAL. A modality appearing once in the whole corpus that fits reasonably inside another goes inside the other.
- AT MOST {max_types} modalities. If you get more, you are separating by topic or by difficulty instead of by anatomy: merge again. The usual is 1-3.
- Order them from most frequent to least: the first is the one the system uses by default.

# EXERCISE TYPES — EACH MODALITY'S KEY
These are the type keys the system knows, each with the sentence that defines it:
{_template_lines()}

- If a template's sentence describes the modality, use its EXACT key.
- If none describes it, write a key of your own: in English, `^[a-z][a-z0-9_]*$`, ASCII only. It names the FORM of the task, never the topic.
- Each template is used at most once in the profile.

For each modality:
- `label`: its readable name, in the language of the material.
- `description`: what it is and how it is recognised. It is read both by the extractor — to decide which modality each exercise in the document belongs to — and by the generator. Describe what distinguishes it from the profile's other modalities, not what they have in common.

# CATALOGUE OF FIELDS
A modality's fields come ONLY from this list, with the name exactly as written:
{_catalog_lines()}

- `{statement}` and `{solution}` go in EVERY modality. `{solution}` goes in even when the material brings no solutions: its extraction guide says when it stays empty.
- An optional field goes in only when the inventory's exemplars really show that piece. When in doubt, leave it out. The usual is 2-4 fields per modality.
- The system adds `{DIFFICULTY_FIELD}` to every modality, and its criterion is written in another step. Do not declare it.
- A field outside this list is not accepted.

# guidance.extraction — HOW EACH FIELD IS EXTRACTED
For each field you declare, `extraction` says how to EXTRACT it from a source document. **Write it in more detail and with more precision than the rest of the texts**: it feeds a later extraction process that has to be exact and deterministic, so be concrete and actionable, and lean on the literal fragments in the inventory. Cover, where they apply: what to copy and whether it goes VERBATIM or normalised; the BOUNDARIES with the neighbouring fields (what belongs to this field and what does NOT, so they do not overlap); the concrete markers or headings in the document that delimit it (e.g. "Solution:", "Proposed exercises"); what to EXCLUDE (enumeration labels, section headers, page artefacts); and when the field stays empty (null) because the exercise does not bring it.

Do not write a generation guide or writing rules: another step writes them.

# {variant} — ONLY WHEN THE MATERIAL ASKS FOR IT
Sometimes a modality is filled in the same way in every exemplar and yet the material sets it in discrete VARIANTS that change the form of the deliverable and that whoever commissions a new exercise would want to pin beforehand: the kind of diagram asked for, the notation the answer is written in, the form of the answer (a table, a proof, a list). Same anatomy, different variant: they are NOT two modalities. But if the variant lives only in the wording of the statement, nobody can ask for it and the system will always produce the most frequent one.

When the inventory shows that variant with TWO OR MORE values among a modality's exemplars, declare the field `{variant}` in that modality, with these keys:
- `label`: the name of the choice, as it will read in a menu («Kind of diagram»).
- `values`: the values the material actually uses, in lower case, in the language of the material; no value no exemplar shows.
- `description`: what tells each value apart and which signal of the statement it is DEDUCED from at extraction.
- `extraction`: how the value is decided when reading an exercise. It is never empty: it can always be deduced.

Three limits, and all three matter. At most ONE `{variant}` field per modality. Only when it changes the FORM of the deliverable: never the topic, the scope or the concept, which the system annotates against the syllabus. And none when the material shows a single value: a list of one option is not a decision.

# embed_fields
The list of fields that, TOGETHER, are read to decide which curriculum concept the exercise practises. It is a list because in some modalities the statement alone does not say what the exercise is about: in «what does the following fragment do?» the statement is a fixed formula and the concept is in the MATERIAL HANDED to the student.

- ALWAYS start with `{statement}`, and add afterwards only the fields the student RECEIVES alongside the statement and without which the exercise cannot be understood: the starting material, the options, the examples.
- NEVER include `{solution}` or the explanation: they are the answer, not the exercise. When measured, including the solution MADE accuracy WORSE.
- Test: cover the field up. If, reading what remains, it can no longer be said which concept is practised, the field goes in the list. If it still can be said, it stays out.
- If the statement suffices on its own, `embed_fields` is exactly `["{statement}"]`.

# OUTPUT RULES
- Return ONE SINGLE JSON object. Nothing before, nothing after.
- No ```json, no backticks, no comments, no explanations.
- The keys of `item_types` and the field names, as the lists above say. The rest of the text (`label`, `description`, `extraction`, the values of `{variant}`) in the language of the material.
- Every text value on ONE SINGLE LINE: no real line breaks, no backticks and no code blocks inside the strings. Escape line breaks (`\\n`) and inner quotes (`\\"`).
- BEFORE ANSWERING, check:
  1. there are no two modalities that would be filled in the same way, and no template is used twice.
  2. every modality carries `{statement}` and `{solution}`, and only catalogue fields.
  3. every declared field brings its `extraction`, concrete and leaning on the inventory.
  4. `embed_fields` starts with `{statement}` and includes neither `{solution}` nor the explanation.
  5. every `{variant}` field brings a `label` and two or more `values` the material really shows.
  6. no modality declares `{DIFFICULTY_FIELD}` or generation rules.

<<<INVENTORY>>>
{findings}
<<<END>>>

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
    See the Spanish set for what was measured.
    """
    context_section = f"\n# TEACHING CONTEXT\n{context_block}\n" if context_block.strip() else ""
    return f"""\
You have received the INVENTORY of exercise modalities that a scan found in a course's teaching material, and the PROFILE consolidated from it: its modalities and their fields, already decided. What is left is to write, for EACH modality of the profile, two things: the criterion of its `{DIFFICULTY_FIELD}` and its `general_generation_rules`. Change nothing of the profile: no modality, no field, no key.
{context_section}
# WHAT YOU MUST PRODUCE
A single JSON object:

{{
  "item_types": {{
    "<key of one modality of the profile>": {{
      "{DIFFICULTY_FIELD}": "<the criterion: opening sentence and the three rungs, each with its signals, an example from THIS modality and its border>",
      "general_generation_rules": ["<rule>", "..."]
    }}
  }}
}}

- One entry for each modality of the profile, with its EXACT key. Not one more, not one fewer.
- All the text in the language of the material.

{_DIFFICULTY_SECTION}
{_RULES_SECTION}
# OUTPUT RULES
- Return ONE SINGLE JSON object. Nothing before, nothing after.
- No ```json, no backticks, no comments, no explanations.
- Every text value on ONE SINGLE LINE: no real line breaks, no backticks and no code blocks inside the strings. Escape line breaks (`\\n`) and inner quotes (`\\"`).
- BEFORE ANSWERING, check:
  1. there is one entry for each modality of the profile, with its exact key.
  2. every criterion opens with the sentence of the axis and goes on with the three rungs in order, each opened by its value between « » and a colon, and every rung brings its observable signals, its example from THIS modality and its border.
  3. every modality brings between 3 and 8 checkable rules, about FORM and not content, particular to that modality, and each rule names the field it applies to when it is about a field.

<<<PROFILE>>>
{profile}
<<<END>>>

<<<INVENTORY>>>
{findings}
<<<END>>>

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
The following consolidation ANSWER of the exemplars profile parses as valid JSON, but the system does not accept it as it is. Correct it.

# PROBLEMS FOUND
{error_msg}

# ANSWER TO CORRECT
{profile}

# CATALOGUE OF FIELDS — the only valid field names
{_catalog_lines()}

# SHAPE OF THE ANSWER
{{"item_types": {{"<key>": {{"label": "...", "description": "...", "embed_fields": ["{statement}"], "fields": {{"{statement}": {{"extraction": "..."}}, "{solution}": {{"extraction": "..."}}}}}}}}}}

# RULES
- Keep the original content (`label`, `description`, `extraction`) as it is; correct ONLY what the problems point at.
- A field outside the catalogue is removed, or renamed to the catalogue field that plays its role, with its `extraction`.
- `item_types` is a NON-EMPTY object. Each key matches `^[a-z][a-z0-9_]*$`, and each modality brings `label`, `description` and `fields`.
- Every modality carries `{statement}` and `{solution}`.
- A `{variant}` field brings a `label` and two or more distinct `values`; if it cannot have them, it is removed.
- Do not declare `{DIFFICULTY_FIELD}`: the system adds it. Do not write `schema`, `primary_field` or generation rules.
- Return ONE SINGLE JSON object. Nothing before, nothing after. No backticks, no comments, no explanations.

JSON:"""
