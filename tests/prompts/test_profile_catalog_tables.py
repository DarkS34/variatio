"""The catalogue's tables in each prompt set: every role named, every name valid and distinct.

`exemplars_profile/catalog.py` holds the roles; each prompt set gives them their words. A
role missing from one set would make `assemble` fail only on the workspaces of that language.
"""

import pytest

from variatio import prompts
from variatio.exemplars_bank.exemplars_profile import catalog
from variatio.exemplars_bank.exemplars_profile.profile import (
    DIFFICULTY_FIELDS,
    RESERVED_FIELD_NAMES,
    ExemplarsProfile,
)
from variatio.utils import languages

ROLES = {entry.role for entry in catalog.FIELDS}
ALWAYS = {entry.role for entry in catalog.FIELDS if entry.always}


@pytest.mark.parametrize("code", languages.LANGUAGES)
@pytest.mark.parametrize("table", ["FIELD_NAMES", "FIELD_LABELS", "FIELD_DESCRIPTIONS"])
def test_every_field_table_covers_exactly_the_catalogue_roles(code, table):
    assert set(getattr(prompts.of(code), table)) == ROLES


@pytest.mark.parametrize("code", languages.LANGUAGES)
def test_field_names_are_valid_distinct_and_not_reserved(code):
    module = prompts.of(code)
    names = list(module.FIELD_NAMES.values())

    assert len(set(names)) == len(names)
    for name in names:
        assert ExemplarsProfile.NAME_RE.match(name), name
        assert name not in RESERVED_FIELD_NAMES
        assert name not in DIFFICULTY_FIELDS
        assert name != module.DIFFICULTY_FIELD


@pytest.mark.parametrize("code", languages.LANGUAGES)
def test_type_templates_cover_the_catalogue_roles_with_valid_distinct_keys(code):
    templates = prompts.of(code).TYPE_TEMPLATES
    keys = [key for key, _ in templates.values()]

    assert set(templates) == set(catalog.TYPE_TEMPLATES)
    assert len(set(keys)) == len(keys)
    for key, sentence in templates.values():
        assert ExemplarsProfile.NAME_RE.match(key), key
        assert sentence.strip()


@pytest.mark.parametrize("code", languages.LANGUAGES)
def test_labels_descriptions_and_the_solution_fallback_are_written(code):
    module = prompts.of(code)

    assert all(text.strip() for text in module.FIELD_LABELS.values())
    assert all(text.strip() for text in module.FIELD_DESCRIPTIONS.values())
    assert module.SOLUTION_FALLBACK_EXTRACTION.strip()


@pytest.mark.parametrize("code", languages.LANGUAGES)
def test_the_prompts_mark_as_always_the_fields_the_catalogue_always_adds(code):
    from importlib import import_module

    profile_module = import_module(f"variatio.prompts.{code}.profile")
    assert set(profile_module._ALWAYS_ROLES) == ALWAYS


@pytest.mark.parametrize("code", languages.LANGUAGES)
def test_consolidation_scan_and_repair_name_every_catalogue_field(code):
    module = prompts.of(code)
    rendered = [
        module.consolidate_exemplars_profile_prompt("inventario", 3),
        module.scan_item_types_prompt("fragmento"),
        module.repair_exemplars_profile_prompt("{}", "- problema"),
    ]
    for text in rendered:
        for name in module.FIELD_NAMES.values():
            assert f"`{name}`" in text, name


@pytest.mark.parametrize("code", languages.LANGUAGES)
def test_consolidation_names_every_template_key(code):
    module = prompts.of(code)
    rendered = module.consolidate_exemplars_profile_prompt("inventario", 3)
    for key, _ in module.TYPE_TEMPLATES.values():
        assert f"`{key}`" in rendered, key
