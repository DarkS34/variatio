"""The closed catalogue of fields a built profile may declare, and the assembly from it.

The consolidation used to invent every field: its name, its schema and its description, a
different set on each build over the same corpus. Now the catalogue fixes all of that, and
the model only chooses which fields each modality carries and writes how to extract them.

The data here has no language: a field is a ROLE, and the prompt set passed in gives each
role its name, label and description. So this module imports neither `prompts/` nor
`inference/`, the same as `guarantee_difficulty`. The difficulty field is not in the
catalogue: `guarantee_difficulty` adds it after the assembly, as before.

Only the builder obeys the catalogue. A person editing a profile may add any field.
"""

import copy
from dataclasses import dataclass

from loguru import logger

from .profile import DIFFICULTY_FIELDS


@dataclass(frozen=True)
class CatalogField:
    """One field of the catalogue: its role and what the builder writes for it."""

    role: str
    schema: dict | None  # None: the model writes the enum (the variant)
    always: bool = False
    embeddable: bool = False
    omittable: bool = False
    decided_by: str | None = None


STATEMENT = "statement"
SOLUTION = "solution"
VARIANT = "variant"

# In artifact order: a built modality lists its fields in this order.
FIELDS: tuple[CatalogField, ...] = (
    CatalogField(STATEMENT, {"type": "string"}, always=True, embeddable=True),
    CatalogField(SOLUTION, {"type": ["string", "null"]}, always=True, omittable=True),
    CatalogField("base_material", {"type": ["string", "null"]}, embeddable=True),
    # Not nullable: a closed question does not exist without its options.
    CatalogField("options", {"type": "array", "items": {"type": "string"}}, embeddable=True),
    CatalogField("explanation", {"type": ["string", "null"]}, omittable=True),
    CatalogField("examples", {"type": ["string", "null"]}, embeddable=True),
    CatalogField(VARIANT, None, decided_by="user"),
)

TYPE_TEMPLATES: tuple[str, ...] = (
    "closed_question",
    "open_question",
    "problem",
    "production",
    "material_analysis",
    "material_modification",
    "case_study",
)

MIN_VARIANT_VALUES = 2


def assemble(answer: dict, prompts) -> tuple[dict, list[str]]:
    """Build a profile from the model's choices and the catalogue, with what is wrong in them.

    The profile is built even when there are problems: a field outside the catalogue is left
    out, and its problem says so. The problems go back to the model in the repair prompt, so
    they are written for it to act on.
    """
    item_types = answer.get("item_types") if isinstance(answer, dict) else None
    if not isinstance(item_types, dict):
        return {"item_types": {}}, ["missing 'item_types' object"]

    problems: list[str] = []
    assembled: dict[str, dict] = {}
    for key, spec in item_types.items():
        if not isinstance(spec, dict):
            problems.append(f"item type '{key}' is not an object")
            continue
        item_type, type_problems = _assemble_type(key, spec, prompts)
        assembled[key] = item_type
        problems.extend(type_problems)
    return {"item_types": assembled}, problems


def _assemble_type(key: str, spec: dict, prompts) -> tuple[dict, list[str]]:
    """Build one modality: the catalogue's fields it names, plus the ones it always carries."""
    chosen = spec.get("fields")
    chosen = chosen if isinstance(chosen, dict) else {}
    roles = {name: role for role, name in prompts.FIELD_NAMES.items()}
    difficulty = {prompts.DIFFICULTY_FIELD, *DIFFICULTY_FIELDS}

    unknown = [name for name in chosen if name not in roles and name not in difficulty]
    problems = [
        f"item type '{key}': field '{name}' is not in the catalogue "
        f"(allowed: {', '.join(prompts.FIELD_NAMES.values())})"
        for name in unknown
    ]

    fields: dict[str, dict] = {}
    for entry in FIELDS:
        name = prompts.FIELD_NAMES[entry.role]
        written = chosen.get(name)
        if written is None and not entry.always:
            continue
        written = written if isinstance(written, dict) else {}
        field, problem = _assemble_field(key, entry, written, prompts)
        if problem:
            problems.append(problem)
        if field is not None:
            fields[name] = field

    primary = prompts.FIELD_NAMES[STATEMENT]
    item_type = {
        "label": spec.get("label"),
        "description": spec.get("description"),
        "primary_field": primary,
        "embed_fields": _embed_fields(spec.get("embed_fields"), fields, primary, prompts),
        "fields": fields,
    }
    return item_type, problems


def _assemble_field(key: str, entry: CatalogField, written: dict, prompts) -> tuple[dict | None, str | None]:
    """Write one field from the catalogue and the model's extraction guide, or say why not."""
    if entry.role == VARIANT:
        return _assemble_variant(key, written, prompts)

    extraction = str(written.get("extraction") or "").strip()
    if entry.role == SOLUTION and not extraction:
        logger.warning(f"«{key}»: no extraction guide for the solution; using the fallback")
        extraction = prompts.SOLUTION_FALLBACK_EXTRACTION
    return _field(entry, entry.schema, prompts.FIELD_LABELS[entry.role],
                  prompts.FIELD_DESCRIPTIONS[entry.role], extraction), None


def _assemble_variant(key: str, written: dict, prompts) -> tuple[dict | None, str | None]:
    """Write the variant from the values and label the model read in the material.

    It is the one field whose label and description are the model's: its values come from
    the exemplars, so nothing fixed can name them.
    """
    name = prompts.FIELD_NAMES[VARIANT]
    raw_values = written.get("values")
    raw_values = raw_values if isinstance(raw_values, list) else []
    values = list(dict.fromkeys(str(v).strip() for v in raw_values if str(v).strip()))
    label = str(written.get("label") or "").strip()
    if len(values) < MIN_VARIANT_VALUES or not label:
        return None, (
            f"item type '{key}': field '{name}' needs a 'label' and at least "
            f"{MIN_VARIANT_VALUES} distinct 'values'; it was left out"
        )
    entry = next(e for e in FIELDS if e.role == VARIANT)
    description = str(written.get("description") or "").strip() or prompts.FIELD_DESCRIPTIONS[VARIANT]
    extraction = str(written.get("extraction") or "").strip()
    return _field(entry, {"enum": values}, label, description, extraction), None


def _field(entry: CatalogField, schema: dict, label: str, description: str, extraction: str) -> dict:
    """One field spec as the profile stores it."""
    field = {"schema": copy.deepcopy(schema), "label": label, "description": description}
    if extraction:
        field["guidance"] = {"extraction": extraction}
    if entry.omittable:
        field["omittable"] = True
    if entry.decided_by:
        field["decided_by"] = entry.decided_by
    return field


def _embed_fields(chosen, fields: dict[str, dict], primary: str, prompts) -> list[str]:
    """The statement first, then the embeddable fields the model named, once each."""
    embeddable = {prompts.FIELD_NAMES[e.role] for e in FIELDS if e.embeddable}
    named = chosen if isinstance(chosen, list) else []
    kept = [n for n in named if isinstance(n, str) and n in embeddable and n in fields]
    return list(dict.fromkeys([primary, *kept]))
