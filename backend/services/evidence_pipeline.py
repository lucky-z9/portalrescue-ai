from typing import Optional

import httpx

from knowledge.query_planner import QueryContextInput, build_search_intent
from schemas.evidence import (
    AiOverviewEvidenceSchema,
    AiOverviewReferenceSchema,
    BundleRetrievalStatus,
    EvidenceBundle,
    EvidenceItem,
    ItemRetrievalStatus,
)
from schemas.scrapingdog import ScrapingdogSearchResponse, ScrapingdogSearchResultItem
from services.evidence_analyzer import (
    check_evidence_addresses_problem,
    deduplicate_search_results,
    deduplicate_webpage_items,
    detect_conflicting_evidence,
)
from services.official_page_service import fetch_and_extract_official_page
from services.scrapingdog_service import ScrapingdogServiceError, search_google

_MIN_MEANINGFUL_TEXT_CHARS = 40


def _classify_extraction_failure(exc: ScrapingdogServiceError) -> ItemRetrievalStatus:
    msg = exc.message.lower()
    if exc.status_code == 504 or "timed out" in msg:
        return "timed_out"
    if "blocked" in msg or "anti-bot" in msg:
        return "blocked"
    if "empty" in msg or "no readable text" in msg:
        return "empty_content"
    return "extraction_failed"


async def build_evidence_bundle(
    question: str,
    *,
    portal_id: Optional[str] = None,
    max_pages: int = 2,
    dynamic: bool = False,
    search_transport: Optional[httpx.AsyncBaseTransport] = None,
    ai_overview_transport: Optional[httpx.AsyncBaseTransport] = None,
    scrape_transport: Optional[httpx.AsyncBaseTransport] = None,
    direct_tls_transport: Optional[httpx.AsyncBaseTransport] = None,
) -> EvidenceBundle:
    """
    Collect and validate official evidence for a user's question:
    1. Redact sensitive PII and build structured search intent via Knowledge Layer.
    2. Query Scrapingdog Google Search + Google AI Overview (validating official domains).
    3. Separate search snippets & AI Overview summary from full webpage extractions.
    4. Extract full webpage content for top validated official URLs (organic + AI Overview refs).
    5. Classify retrieval outcomes transparently for OpenRouter / Gemini / Evidence-Only Mode.
    """
    intent = build_search_intent(
        QueryContextInput(question=question, portal_id=portal_id)
    )
    search_query = (
        intent.planned_queries[0]
        if intent.planned_queries
        else intent.original_question
    )

    try:
        search_res: ScrapingdogSearchResponse = await search_google(
            search_query,
            portal_id=intent.portal_id,
            use_ai_overview=True,
            transport=search_transport,
            ai_overview_transport=ai_overview_transport,
        )
    except ScrapingdogServiceError as exc:
        return EvidenceBundle(
            user_question=intent.original_question,
            detected_portal=intent.portal_name,
            detected_portal_id=intent.portal_id,
            portal_support_tier=intent.portal_support_tier,
            detected_service=intent.service,
            detected_problem_category=intent.problem_category,
            detected_error_code=intent.error_code,
            search_query_used=search_query,
            retrieval_status="search_failed",
            evidence_addresses_problem=False,
            privacy_warnings=intent.privacy_warnings,
            missing_context=intent.missing_context,
            clarification_questions=intent.clarification_questions,
            search_error_status_code=exc.status_code,
            status_message=exc.message,
        )

    ai_overview_schema: Optional[AiOverviewEvidenceSchema] = None
    ai_overview_ref_items: list[ScrapingdogSearchResultItem] = []
    if search_res.ai_overview and search_res.ai_overview.available:
        ov = search_res.ai_overview
        ai_overview_schema = AiOverviewEvidenceSchema(
            available=True,
            summary_text=ov.summary_text,
            text_blocks=list(ov.text_blocks),
            references=[
                AiOverviewReferenceSchema(
                    title=ref.title,
                    link=ref.link,
                    snippet=ref.snippet,
                    source=ref.source,
                    normalized_domain=ref.normalized_domain,
                )
                for ref in ov.references
            ],
            rejected_references_count=ov.rejected_references_count,
            source_mode=ov.source_mode,
        )
        for idx, ref in enumerate(ov.references, start=1):
            ai_overview_ref_items.append(
                ScrapingdogSearchResultItem(
                    title=ref.title,
                    link=ref.link,
                    snippet=ref.snippet or ov.summary_text[:300],
                    source=ref.source,
                    rank=idx,
                    matched_portal_id=ref.matched_portal_id,
                    normalized_domain=ref.normalized_domain,
                )
            )

    candidate_results = [*search_res.results, *ai_overview_ref_items]

    # Case 1: Google search returned zero organic results and zero validated AI Overview refs.
    if search_res.total_organic_count == 0 and not ai_overview_ref_items:
        return EvidenceBundle(
            user_question=intent.original_question,
            detected_portal=intent.portal_name,
            detected_portal_id=intent.portal_id,
            portal_support_tier=intent.portal_support_tier,
            detected_service=intent.service,
            detected_problem_category=intent.problem_category,
            detected_error_code=intent.error_code,
            search_query_used=search_query,
            retrieval_status="no_search_results",
            evidence_addresses_problem=False,
            privacy_warnings=intent.privacy_warnings,
            missing_context=intent.missing_context,
            clarification_questions=intent.clarification_questions,
            ai_overview=ai_overview_schema,
            rejected_unapproved_urls_count=search_res.rejected_count,
            status_message=(
                "No organic search results were returned, though Google AI Overview text was retrieved."
                if ai_overview_schema and ai_overview_schema.summary_text
                else "No search results were returned for the official query."
            ),
        )

    # Case 2: Search returned results, but none passed official-domain validation (nor AI Overview refs).
    if len(candidate_results) == 0:
        return EvidenceBundle(
            user_question=intent.original_question,
            detected_portal=intent.portal_name,
            detected_portal_id=intent.portal_id,
            portal_support_tier=intent.portal_support_tier,
            detected_service=intent.service,
            detected_problem_category=intent.problem_category,
            detected_error_code=intent.error_code,
            search_query_used=search_query,
            retrieval_status="insufficient_evidence",
            evidence_addresses_problem=False,
            privacy_warnings=intent.privacy_warnings,
            missing_context=intent.missing_context,
            clarification_questions=intent.clarification_questions,
            ai_overview=ai_overview_schema,
            rejected_unapproved_urls_count=search_res.rejected_count,
            status_message=(
                "Search results were found, but none matched an approved official portal domain."
            ),
        )

    unique_results, dup_search_removed = deduplicate_search_results(candidate_results)

    # Collect search snippets separately — NEVER labeled as full_webpage.
    search_snippets: list[EvidenceItem] = []
    for item in unique_results:
        if item.snippet.strip():
            search_snippets.append(
                EvidenceItem(
                    user_question=intent.original_question,
                    detected_portal=intent.portal_name,
                    detected_error_code=intent.error_code,
                    official_source_url=item.link,
                    normalized_domain=item.normalized_domain,
                    page_title=item.title,
                    extracted_content=item.snippet.strip(),
                    evidence_type="search_snippet",
                    retrieval_status="snippet_only",
                    content_trust_level="untrusted_search_snippet",
                    publication_date=None,
                )
            )

    webpage_evidence: list[EvidenceItem] = []
    failed_extractions: list[EvidenceItem] = []

    # Prioritize HTML official webpages ahead of downloadable PDF links so extraction slots
    # yield full readable page content whenever available, while keeping snippets for all.
    html_candidates = [
        item
        for item in unique_results
        if not item.link.strip().lower().split("?", 1)[0].endswith(".pdf")
    ]
    pdf_candidates = [
        item
        for item in unique_results
        if item.link.strip().lower().split("?", 1)[0].endswith(".pdf")
    ]
    ordered_for_extraction = [*html_candidates, *pdf_candidates][:max_pages]

    for item in ordered_for_extraction:
        try:
            extracted = await fetch_and_extract_official_page(
                item.link,
                portal_id=intent.portal_id or item.matched_portal_id,
                dynamic=dynamic,
                search_snippet=item.snippet or None,
                transport=scrape_transport,
                direct_tls_transport=direct_tls_transport,
            )
            full_text = extracted.content.extracted_text.strip()
            if len(full_text) < _MIN_MEANINGFUL_TEXT_CHARS and not extracted.content.instructions:
                failed_extractions.append(
                    EvidenceItem(
                        user_question=intent.original_question,
                        detected_portal=intent.portal_name,
                        detected_error_code=intent.error_code,
                        official_source_url=item.link,
                        normalized_domain=extracted.normalized_domain,
                        page_title=extracted.content.title or item.title,
                        extracted_content=full_text,
                        evidence_type="full_webpage",
                        retrieval_status="empty_content",
                        content_trust_level="untrusted_external_webpage",
                        publication_date=extracted.content.publication_date,
                        failure_reason="Extracted webpage text was too short to provide reliable evidence.",
                    )
                )
                continue

            webpage_evidence.append(
                EvidenceItem(
                    user_question=intent.original_question,
                    detected_portal=intent.portal_name,
                    detected_error_code=intent.error_code,
                    official_source_url=extracted.source_url,
                    normalized_domain=extracted.normalized_domain,
                    page_title=extracted.content.title or item.title,
                    extracted_content=full_text,
                    evidence_type="full_webpage",
                    retrieval_status="extracted",
                    content_trust_level="untrusted_external_webpage",
                    publication_date=extracted.content.publication_date,
                    headings=extracted.content.headings,
                    instructions=extracted.content.instructions,
                )
            )
        except ScrapingdogServiceError as exc:
            failed_extractions.append(
                EvidenceItem(
                    user_question=intent.original_question,
                    detected_portal=intent.portal_name,
                    detected_error_code=intent.error_code,
                    official_source_url=item.link,
                    normalized_domain=item.normalized_domain,
                    page_title=item.title,
                    extracted_content="",
                    evidence_type="full_webpage",
                    retrieval_status=_classify_extraction_failure(exc),
                    content_trust_level="untrusted_external_webpage",
                    failure_reason=exc.message,
                )
            )

    webpage_evidence, dup_pages_removed = deduplicate_webpage_items(webpage_evidence)
    total_duplicates_removed = dup_search_removed + dup_pages_removed

    has_full = len(webpage_evidence) > 0
    has_snippets = len(search_snippets) > 0

    has_conflict, conflict_notes = detect_conflicting_evidence(
        webpage_evidence, search_snippets
    )
    addresses_problem, homepage_only, relevance_note = check_evidence_addresses_problem(
        user_question=intent.original_question,
        error_code=intent.error_code,
        service=intent.service,
        webpage_evidence=webpage_evidence,
        search_snippets=search_snippets,
    )

    bundle_status: BundleRetrievalStatus
    status_message: str
    if has_conflict:
        bundle_status = "conflicting_evidence"
        status_message = (
            conflict_notes[0]
            if conflict_notes
            else "Conflicting information was found across official sources."
        )
    elif has_full and (homepage_only or not addresses_problem):
        bundle_status = "insufficient_evidence"
        status_message = (
            relevance_note
            or "Retrieved official page did not specifically confirm guidance for your reported issue."
        )
    elif has_full:
        bundle_status = "sufficient_evidence"
        status_message = (
            f"Extracted full webpage evidence from {len(webpage_evidence)} official page(s)."
        )
    elif has_snippets:
        bundle_status = "snippet_only_evidence"
        status_message = (
            "Full webpage extraction did not succeed; only search snippets from official URLs are available."
        )
    elif failed_extractions:
        bundle_status = "extraction_failed"
        status_message = (
            "Official pages were found, but webpage extraction failed and no search snippets were available."
        )
    else:
        bundle_status = "insufficient_evidence"
        status_message = "Insufficient official evidence retrieved for this question."

    return EvidenceBundle(
        user_question=intent.original_question,
        detected_portal=intent.portal_name,
        detected_portal_id=intent.portal_id,
        portal_support_tier=intent.portal_support_tier,
        detected_service=intent.service,
        detected_problem_category=intent.problem_category,
        detected_error_code=intent.error_code,
        search_query_used=search_query,
        retrieval_status=bundle_status,
        has_full_webpage_evidence=has_full,
        has_search_snippet_evidence=has_snippets,
        evidence_addresses_problem=addresses_problem,
        homepage_only_evidence=homepage_only,
        has_conflicting_evidence=has_conflict,
        conflict_notes=conflict_notes,
        duplicate_sources_removed=total_duplicates_removed,
        privacy_warnings=intent.privacy_warnings,
        missing_context=intent.missing_context,
        clarification_questions=intent.clarification_questions,
        ai_overview=ai_overview_schema,
        search_snippets=search_snippets,
        webpage_evidence=webpage_evidence,
        failed_extractions=failed_extractions,
        rejected_unapproved_urls_count=search_res.rejected_count,
        status_message=status_message,
    )
