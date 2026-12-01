from html.parser import HTMLParser
import re
from typing import Optional

from schemas.extraction import ExtractedWebpageContent

_WHITESPACE_RE = re.compile(r"\s+")
_CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")

# Tags whose entire subtree should be ignored as non-content / boilerplate.
# Note: Do NOT ignore `<form>` because many Indian ASP.NET (.gov.in) portals
# wrap the entire document body inside a top-level `<form id="form1">`.
_IGNORED_TAGS = frozenset(
    {
        "script",
        "style",
        "noscript",
        "template",
        "svg",
        "iframe",
        "nav",
        "header",
        "footer",
        "aside",
        "button",
        "select",
        "option",
    }
)

_VOID_TAGS = frozenset(
    {
        "area",
        "base",
        "br",
        "col",
        "embed",
        "hr",
        "img",
        "input",
        "link",
        "meta",
        "param",
        "source",
        "track",
        "wbr",
    }
)

_BOILERPLATE_ATTR_TOKENS = (
    "navbar",
    "nav-menu",
    "navmenu",
    "navigation",
    "sidebar",
    "side-bar",
    "footer",
    "site-footer",
    "site-header",
    "breadcrumb",
    "advertisement",
    "ad-banner",
    "adsense",
    "cookie-banner",
    "cookie-consent",
    "social-share",
    "skip-link",
    "menu-bar",
)

_BOILERPLATE_ROLES = frozenset(
    {"navigation", "banner", "contentinfo", "complementary", "search"}
)

_HEADING_TAGS = frozenset({"h1", "h2", "h3", "h4"})

_DATE_META_KEYS = frozenset(
    {
        "article:published_time",
        "article:modified_time",
        "og:updated_time",
        "pubdate",
        "publishdate",
        "publish_date",
        "date",
        "dc.date",
        "dc.date.issued",
        "dcterms.issued",
        "last-modified",
    }
)


def _normalize_text(raw: str) -> str:
    cleaned = _CONTROL_CHARS_RE.sub(" ", raw)
    return _WHITESPACE_RE.sub(" ", cleaned).strip()


def _is_boilerplate_element(attrs: dict[str, str]) -> bool:
    role = attrs.get("role", "").strip().lower()
    if role in _BOILERPLATE_ROLES:
        return True

    combined = f"{attrs.get('id', '')} {attrs.get('class', '')}".lower()
    return any(token in combined for token in _BOILERPLATE_ATTR_TOKENS)


class _OfficialHTMLParser(HTMLParser):
    """
    Fault-tolerant HTML parser that extracts title, headings, paragraphs,
    list-item instructions, and explicit date metadata while stripping scripts,
    navigation, ads, comments, and boilerplate containers.
    """

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.title: Optional[str] = None
        self.headings: list[str] = []
        self.paragraphs: list[str] = []
        self.instructions: list[str] = []
        self.publication_date: Optional[str] = None

        self._ignore_stack: list[str] = []
        self._in_title = False
        self._title_buf: list[str] = []

        self._current_block_tag: Optional[str] = None
        self._block_buf: list[str] = []

    def handle_comment(self, data: str) -> None:
        # Explicitly drop HTML comments so hidden prompt-injection text is ignored.
        return

    def handle_starttag(self, tag: str, attrs: list[tuple[str, Optional[str]]]) -> None:
        tag_lower = tag.lower()
        attr_map = {k.lower(): (v or "") for k, v in attrs}

        # Extract explicit meta / time publication dates even if inside <head>.
        if tag_lower == "meta":
            meta_key = (
                attr_map.get("property") or attr_map.get("name") or attr_map.get("http-equiv") or ""
            ).strip().lower()
            content_val = _normalize_text(attr_map.get("content", ""))
            if meta_key in _DATE_META_KEYS and content_val and not self.publication_date:
                self.publication_date = content_val
            return

        if tag_lower == "time" and not self.publication_date:
            dt = _normalize_text(attr_map.get("datetime", ""))
            if dt:
                self.publication_date = dt

        if tag_lower in _VOID_TAGS:
            return

        if tag_lower == "title" and not self._ignore_stack:
            self._in_title = True
            self._title_buf.clear()
            return

        if self._ignore_stack:
            self._ignore_stack.append(tag_lower)
            return

        if tag_lower in _IGNORED_TAGS or _is_boilerplate_element(attr_map):
            self._flush_block()
            self._ignore_stack.append(tag_lower)
            return

        if tag_lower in _HEADING_TAGS or tag_lower in ("p", "li"):
            self._flush_block()
            self._current_block_tag = tag_lower
            self._block_buf.clear()

    def handle_endtag(self, tag: str) -> None:
        tag_lower = tag.lower()

        if tag_lower == "title" and self._in_title:
            self._in_title = False
            candidate = _normalize_text("".join(self._title_buf))
            if candidate and not self.title:
                self.title = candidate
            self._title_buf.clear()
            return

        if self._ignore_stack:
            # Handle malformed HTML where an end tag closes a parent or mismatched tag.
            if tag_lower in self._ignore_stack:
                while self._ignore_stack:
                    popped = self._ignore_stack.pop()
                    if popped == tag_lower:
                        break
            return

        if self._current_block_tag == tag_lower:
            self._flush_block()

    def handle_data(self, data: str) -> None:
        if self._in_title:
            self._title_buf.append(data)
            return
        if self._ignore_stack:
            return
        if self._current_block_tag is not None:
            self._block_buf.append(data)

    def finalize(self) -> None:
        self._flush_block()

    def _flush_block(self) -> None:
        if self._current_block_tag is None:
            return
        text = _normalize_text("".join(self._block_buf))
        tag = self._current_block_tag
        self._current_block_tag = None
        self._block_buf.clear()

        if not text:
            return

        if tag in _HEADING_TAGS:
            if text not in self.headings:
                self.headings.append(text)
        elif tag == "p":
            if text not in self.paragraphs:
                self.paragraphs.append(text)
        elif tag == "li":
            if len(text) >= 4 and text not in self.instructions:
                self.instructions.append(text)


def extract_content_from_html(
    html: str,
    *,
    header_last_modified: Optional[str] = None,
) -> ExtractedWebpageContent:
    """
    Parse raw HTML (including malformed HTML) into structured untrusted content.
    Never invents missing titles or publication dates.
    """
    parser = _OfficialHTMLParser()
    parser.feed(html)
    parser.close()
    parser.finalize()

    title = parser.title or (parser.headings[0] if parser.headings else None)
    publication_date = parser.publication_date
    if not publication_date and header_last_modified:
        cleaned_header_date = _normalize_text(header_last_modified)
        if cleaned_header_date:
            publication_date = cleaned_header_date

    combined_parts: list[str] = []
    if title:
        combined_parts.append(title)
    for heading in parser.headings:
        if heading != title:
            combined_parts.append(heading)
    combined_parts.extend(parser.paragraphs)
    combined_parts.extend(parser.instructions)

    extracted_text = "\n".join(combined_parts).strip()

    return ExtractedWebpageContent(
        title=title,
        headings=parser.headings,
        paragraphs=parser.paragraphs,
        instructions=parser.instructions,
        publication_date=publication_date,
        extracted_text=extracted_text,
    )


_JS_SHELL_MARKERS = (
    'id="root"',
    "id='root'",
    'id="app"',
    "id='app'",
    'id="__next"',
    "id='__next'",
    "enable javascript",
    "you need to enable javascript to run this app",
    "javascript is required",
)


def detect_js_shell_html(
    raw_html: str,
    extracted: ExtractedWebpageContent,
) -> bool:
    """
    Detect whether raw HTML is an empty client-side SPA shell that returned
    virtually no readable static text but contains JS mount containers or scripts.
    """
    stripped_html = (raw_html or "").strip()
    if len(stripped_html) < 40:
        return False

    extracted_len = len(extracted.extracted_text.strip())
    if extracted_len >= 80 or extracted.instructions or len(extracted.paragraphs) >= 2:
        return False

    lowered = stripped_html.lower()
    has_script = "<script" in lowered
    has_shell_marker = any(marker in lowered for marker in _JS_SHELL_MARKERS)
    return has_script and (has_shell_marker or extracted_len < 40)
