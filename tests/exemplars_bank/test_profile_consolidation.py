"""The consolidation's first call with the model simulated: the answer becomes a profile.

The model chooses modalities, catalogue fields and extraction guides; `catalog.assemble`
writes the profile. An answer the catalogue refuses goes back to the model that wrote it.
"""

import json
from types import SimpleNamespace

import pytest

from variatio import prompts
from variatio.exemplars_bank.exemplars_profile import build as builder_module
from variatio.exemplars_bank.exemplars_profile.profile import ExemplarsProfile

ES = prompts.of("es")


def _builder(attempts: int = 1):
    builder = object.__new__(builder_module.ExemplarsProfileBuilder)
    builder.prompts = ES
    builder.consolidate_model = "consolidador"
    builder.max_item_types = 3
    builder.max_repair_attempts = attempts
    builder._context_cache = ""
    return builder


def _answer(fields: dict) -> str:
    return json.dumps({
        "item_types": {
            "problema": {
                "label": "Problema",
                "description": "Una tarea con procedimiento.",
                "embed_fields": ["enunciado"],
                "fields": fields,
            }
        }
    })


@pytest.fixture
def model(monkeypatch):
    """A simulated model that answers in order and remembers who was asked what."""
    calls: list[dict] = []
    answers: list[str] = []

    def generate(**kwargs):
        calls.append(kwargs)
        return SimpleNamespace(response=answers.pop(0))

    monkeypatch.setattr(builder_module.inference, "generate", generate)
    monkeypatch.setattr(builder_module.inference, "supports_thinking", lambda model: False)
    monkeypatch.setattr(builder_module, "engine_profile", lambda: SimpleNamespace(REPAIR_LLM="reparador"))
    return SimpleNamespace(calls=calls, answers=answers)


def test_an_accepted_answer_becomes_a_loadable_profile_in_one_call(model):
    model.answers.append(_answer({"enunciado": {"extraction": "Copia el enunciado."},
                                  "solucion": {"extraction": "Copia la solución."}}))

    profile = _builder()._infer("inventario")

    assert len(model.calls) == 1
    item_type = profile["item_types"]["problema"]
    assert item_type["primary_field"] == "enunciado"
    assert item_type["fields"]["solucion"]["label"] == ES.FIELD_LABELS["solution"]
    ExemplarsProfile.validate_raw(profile)


def test_an_unknown_field_goes_back_to_the_consolidation_model_with_the_problem(model):
    model.answers.append(_answer({"enunciado": {"extraction": "x"}, "pista": {"extraction": "y"}}))
    model.answers.append(_answer({"enunciado": {"extraction": "x"}, "explicacion": {"extraction": "y"}}))

    profile = _builder()._infer("inventario")

    repair = model.calls[1]
    assert repair["model"] == "consolidador"
    assert "'pista'" in repair["prompt"] and '"pista"' in repair["prompt"]
    assert set(profile["item_types"]["problema"]["fields"]) == {"enunciado", "solucion", "explicacion"}


def test_unreadable_json_goes_to_the_repair_model(model):
    model.answers.append("esto no es JSON")
    model.answers.append(_answer({"enunciado": {"extraction": "x"}}))

    profile = _builder()._infer("inventario")

    assert model.calls[1]["model"] == "reparador"
    assert "problema" in profile["item_types"]


def test_problems_left_after_the_repairs_still_return_the_assembled_profile(model):
    model.answers.append(_answer({"enunciado": {"extraction": "x"}, "pista": {}}))

    profile = _builder(attempts=0)._infer("inventario")

    assert set(profile["item_types"]["problema"]["fields"]) == {"enunciado", "solucion"}


def test_no_readable_answer_returns_nothing(model):
    model.answers.append("no")

    assert _builder(attempts=0)._infer("inventario") == {}
