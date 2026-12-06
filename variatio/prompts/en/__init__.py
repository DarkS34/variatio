"""The English prompt set, mirroring the Spanish one and carrying none of its measurements.

Interchangeable with `es/` by construction: the same names, the same signatures and the
same JSON keys, which is what lets a caller hold one without knowing which.
"""

from .admissibility import (
    classify_instructions_prompt,
)
from .context import (
    synthesize_content_context_prompt,
)
from .descriptions import (
    concept_description_prompt,
    describe_domain_concepts_prompt,
)
from .generation import (
    generate_content_prompt,
)
from .knowledge_graph import (
    assign_leftover_concepts_prompt,
    curate_graph_domains_prompt,
    extract_typed_graph_prompt,
    filter_graph_nodes_prompt,
    glean_typed_graph_prompt,
    link_cross_domain_relations_prompt,
    link_domain_relations_prompt,
    merge_candidate_groups_prompt,
    review_taggable_concepts_prompt,
    segment_syllabus_prompt,
)
from .profile import (
    DIFFICULTY_FALLBACK_DESCRIPTION,
    DIFFICULTY_FALLBACK_EXTRACTION,
    DIFFICULTY_FIELD,
    DIFFICULTY_LEVELS,
    FIELD_DESCRIPTIONS,
    FIELD_LABELS,
    FIELD_NAMES,
    SOLUTION_FALLBACK_EXTRACTION,
    TYPE_TEMPLATES,
    consolidate_exemplars_profile_prompt,
    criteria_and_rules_prompt,
    repair_exemplars_profile_prompt,
    scan_item_types_prompt,
)
LANGUAGE = "en"

from .repair import (
    json_repair_prompt,
)
from .sources import (
    CORRECT_ANSWER_MARK,
    EMPTY_IMAGE_MARK,
    EMPTY_PAGE_MARK,
    IMAGE_RULES,
    SEAM_SEPARATORS,
    format_content_prompt,
    merge_pages_prompt,
    transcribe_image_prompt,
    transcribe_page_prompt,
    transcribe_retry_note,
)
from .tagging import (
    tag_concepts_prompt,
)

__all__ = [
    "LANGUAGE",
    "CORRECT_ANSWER_MARK",
    "DIFFICULTY_FALLBACK_DESCRIPTION",
    "DIFFICULTY_FALLBACK_EXTRACTION",
    "DIFFICULTY_FIELD",
    "DIFFICULTY_LEVELS",
    "EMPTY_IMAGE_MARK",
    "EMPTY_PAGE_MARK",
    "FIELD_DESCRIPTIONS",
    "FIELD_LABELS",
    "FIELD_NAMES",
    "IMAGE_RULES",
    "SEAM_SEPARATORS",
    "SOLUTION_FALLBACK_EXTRACTION",
    "TYPE_TEMPLATES",
    "assign_leftover_concepts_prompt",
    "classify_instructions_prompt",
    "concept_description_prompt",
    "consolidate_exemplars_profile_prompt",
    "criteria_and_rules_prompt",
    "curate_graph_domains_prompt",
    "describe_domain_concepts_prompt",
    "extract_typed_graph_prompt",
    "filter_graph_nodes_prompt",
    "format_content_prompt",
    "generate_content_prompt",
    "glean_typed_graph_prompt",
    "json_repair_prompt",
    "link_cross_domain_relations_prompt",
    "link_domain_relations_prompt",
    "merge_candidate_groups_prompt",
    "merge_pages_prompt",
    "repair_exemplars_profile_prompt",
    "review_taggable_concepts_prompt",
    "scan_item_types_prompt",
    "segment_syllabus_prompt",
    "synthesize_content_context_prompt",
    "tag_concepts_prompt",
    "transcribe_image_prompt",
    "transcribe_page_prompt",
    "transcribe_retry_note",
]
