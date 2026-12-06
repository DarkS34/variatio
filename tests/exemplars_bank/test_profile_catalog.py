"""The catalogue assembly: what the model chooses, and what the catalogue writes for it.

The prompt set is a stub here: the real tables arrive in the prompt sets in a later part,
and `assemble` only reads them through the object it is given.
"""

from types import SimpleNamespace

import pytest

from variatio import prompts as prompts_pkg
from variatio.exemplars_bank.exemplars_profile.build import guarantee_difficulty
from variatio.exemplars_bank.exemplars_profile.catalog import FIELDS, assemble
from variatio.exemplars_bank.exemplars_profile.profile import ExemplarsProfile

ES = prompts_pkg.of("es")

NAMES = {
    "statement": "enunciado",
    "solution": "solucion",
    "base_material": "material_base",
    "options": "opciones",
    "explanation": "explicacion",
    "examples": "ejemplos",
    "variant": "variante",
}

PROMPTS = SimpleNamespace(
    FIELD_NAMES=NAMES,
    FIELD_LABELS={role: f"Etiqueta {role}" for role in NAMES},
    FIELD_DESCRIPTIONS={role: f"Descripción {role}" for role in NAMES},
    SOLUTION_FALLBACK_EXTRACTION="Copia la solución si la hay.",
    DIFFICULTY_FIELD=ES.DIFFICULTY_FIELD,
    DIFFICULTY_LEVELS=ES.DIFFICULTY_LEVELS,
    DIFFICULTY_FALLBACK_DESCRIPTION=ES.DIFFICULTY_FALLBACK_DESCRIPTION,
    DIFFICULTY_FALLBACK_EXTRACTION=ES.DIFFICULTY_FALLBACK_EXTRACTION,
)


def _answer(fields: dict, embed: list | None = None, key: str = "problema") -> dict:
    return {
        "item_types": {
            key: {
                "label": "Problema",
                "description": "Una tarea con procedimiento.",
                "embed_fields": embed if embed is not None else ["enunciado"],
                "fields": fields,
            }
        }
    }


def test_every_role_is_named_once_in_the_catalogue():
    roles = [entry.role for entry in FIELDS]

    assert len(roles) == len(set(roles)) == len(NAMES)
    assert set(roles) == set(NAMES)


def test_catalogue_writes_schema_label_and_description_and_keeps_the_extraction():
    answer = _answer({"enunciado": {"extraction": "Copia el enunciado."},
                      "explicacion": {"extraction": "Copia la explicación."}})

    profile, problems = assemble(answer, PROMPTS)

    assert problems == []
    explanation = profile["item_types"]["problema"]["fields"]["explicacion"]
    assert explanation == {
        "schema": {"type": ["string", "null"]},
        "label": "Etiqueta explanation",
        "description": "Descripción explanation",
        "guidance": {"extraction": "Copia la explicación."},
        "omittable": True,
    }


def test_missing_solution_is_added_with_the_fallback_extraction():
    profile, problems = assemble(_answer({"enunciado": {"extraction": "x"}}), PROMPTS)

    solution = profile["item_types"]["problema"]["fields"]["solucion"]
    assert problems == []
    assert solution["guidance"] == {"extraction": PROMPTS.SOLUTION_FALLBACK_EXTRACTION}
    assert solution["omittable"] is True


def test_missing_statement_is_added_and_is_the_primary_field():
    profile, _ = assemble(_answer({"solucion": {"extraction": "x"}}), PROMPTS)

    item_type = profile["item_types"]["problema"]
    assert item_type["primary_field"] == "enunciado"
    assert "enunciado" in item_type["fields"]
    assert "guidance" not in item_type["fields"]["enunciado"]


def test_unknown_field_is_left_out_and_reported():
    answer = _answer({"enunciado": {"extraction": "x"}, "pista": {"extraction": "y"}})

    profile, problems = assemble(answer, PROMPTS)

    assert "pista" not in profile["item_types"]["problema"]["fields"]
    assert len(problems) == 1
    assert "'pista'" in problems[0] and "catalogue" in problems[0]


def test_difficulty_named_by_the_model_is_ignored_without_a_problem():
    answer = _answer({"enunciado": {"extraction": "x"}, ES.DIFFICULTY_FIELD: {"extraction": "y"}})

    profile, problems = assemble(answer, PROMPTS)

    assert problems == []
    assert ES.DIFFICULTY_FIELD not in profile["item_types"]["problema"]["fields"]


def test_fields_follow_the_catalogue_order():
    answer = _answer({"explicacion": {}, "opciones": {}, "material_base": {}, "enunciado": {}})

    profile, _ = assemble(answer, PROMPTS)

    assert list(profile["item_types"]["problema"]["fields"]) == [
        "enunciado", "solucion", "material_base", "opciones", "explicacion",
    ]


def test_embed_fields_put_the_statement_first_and_keep_only_embeddable_declared_fields():
    answer = _answer(
        {"enunciado": {}, "material_base": {}, "explicacion": {}},
        embed=["material_base", "explicacion", "ejemplos", "material_base", 3],
    )

    profile, _ = assemble(answer, PROMPTS)

    assert profile["item_types"]["problema"]["embed_fields"] == ["enunciado", "material_base"]


def test_variant_takes_its_label_values_and_description_from_the_model():
    variant = {"label": "Tipo de diagrama", "values": ["clases", "secuencia", "clases"],
               "description": "Qué diagrama se pide.", "extraction": "Lee el diagrama."}

    profile, problems = assemble(_answer({"enunciado": {}, "variante": variant}), PROMPTS)

    field = profile["item_types"]["problema"]["fields"]["variante"]
    assert problems == []
    assert field["schema"] == {"enum": ["clases", "secuencia"]}
    assert field["label"] == "Tipo de diagrama"
    assert field["description"] == "Qué diagrama se pide."
    assert field["decided_by"] == "user"


@pytest.mark.parametrize("variant", [
    {"label": "Tipo", "values": ["solo"]},
    {"label": "Tipo", "values": ["uno", "uno"]},
    {"values": ["uno", "dos"]},
    {"label": "Tipo", "values": "uno, dos"},
])
def test_unusable_variant_is_left_out_and_reported(variant):
    profile, problems = assemble(_answer({"enunciado": {}, "variante": variant}), PROMPTS)

    assert "variante" not in profile["item_types"]["problema"]["fields"]
    assert len(problems) == 1 and "'variante'" in problems[0]


def test_answer_without_item_types_is_a_problem():
    profile, problems = assemble({"tipos": {}}, PROMPTS)

    assert profile == {"item_types": {}}
    assert problems == ["missing 'item_types' object"]


def test_item_type_that_is_not_an_object_is_reported_and_skipped():
    profile, problems = assemble({"item_types": {"problema": "texto"}}, PROMPTS)

    assert profile == {"item_types": {}}
    assert problems == ["item type 'problema' is not an object"]


def test_assembled_profile_loads_after_the_difficulty_is_guaranteed():
    answer = _answer(
        {"enunciado": {"extraction": "x"}, "opciones": {"extraction": "y"},
         "variante": {"label": "Tipo", "values": ["a", "b"]}},
        embed=["enunciado", "opciones"],
    )

    profile, problems = assemble(answer, PROMPTS)
    profile = guarantee_difficulty(profile, PROMPTS)

    assert problems == []
    ExemplarsProfile.validate_raw(profile)


def test_assemble_does_not_change_the_answer():
    answer = _answer({"enunciado": {"extraction": "x"}}, embed=["enunciado"])
    before = repr(answer)

    profile, _ = assemble(answer, PROMPTS)
    guarantee_difficulty(profile, PROMPTS)

    assert repr(answer) == before
