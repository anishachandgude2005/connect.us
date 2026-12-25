import math
from dataclasses import dataclass

from config.validation import ValidationError

DEFAULT_PAGE_SIZE = 10
MAX_PAGE_SIZE = 100
SORT_DIRECTIONS = {"asc": "ASC", "desc": "DESC"}
LIKE_ESCAPE_CHARACTER = "!"


@dataclass(frozen=True)
class ListParams:
    page: int | None
    page_size: int
    search: str
    order_by: str


def _optional_positive_int(value, name):
    if value in (None, ""):
        return None
    try:
        number = int(value)
    except (TypeError, ValueError):
        raise ValidationError(f"{name} must be a whole number.") from None
    if number < 1:
        raise ValidationError(f"{name} must be 1 or more.")
    return number


def parse_list_params(args, sortable_columns, default_sort, *, default_order="asc", tiebreaker="id"):
    """Read page, page_size, search, sort and order from a request's query string.

    `sortable_columns` maps the public sort name to its SQL column, so only allow-listed
    columns ever reach the ORDER BY clause. Without `page` the caller returns every row.
    """
    page = _optional_positive_int(args.get("page"), "page")
    page_size = _optional_positive_int(args.get("page_size"), "page_size") or DEFAULT_PAGE_SIZE
    if page_size > MAX_PAGE_SIZE:
        raise ValidationError(f"page_size must be {MAX_PAGE_SIZE} or fewer.")

    sort = args.get("sort") or default_sort
    if sort not in sortable_columns:
        raise ValidationError(f"sort must be one of: {', '.join(sortable_columns)}.")
    direction = (args.get("order") or default_order).lower()
    if direction not in SORT_DIRECTIONS:
        raise ValidationError("order must be asc or desc.")

    # The tiebreaker keeps page boundaries stable when the sort column has duplicates. It follows
    # the direction, so "newest first" also puts the later of two same-second rows first.
    order_by = f"{sortable_columns[sort]} {SORT_DIRECTIONS[direction]}, {tiebreaker} {SORT_DIRECTIONS[direction]}"
    return ListParams(page, page_size, (args.get("search") or "").strip(), order_by)


def search_filter(columns, search):
    """Case-insensitive substring match on any column; % and _ typed by the user stay literal."""
    if not search:
        return "", ()
    escaped = (
        search.lower()
        .replace(LIKE_ESCAPE_CHARACTER, LIKE_ESCAPE_CHARACTER * 2)
        .replace("%", f"{LIKE_ESCAPE_CHARACTER}%")
        .replace("_", f"{LIKE_ESCAPE_CHARACTER}_")
    )
    condition = " OR ".join(
        f"LOWER({column}) LIKE %s ESCAPE '{LIKE_ESCAPE_CHARACTER}'" for column in columns
    )
    return f" AND ({condition})", tuple(f"%{escaped}%" for _ in columns)


def fetch_page(db, *, select_sql, from_sql, params, list_params):
    """Run a list query; returns (rows, pagination), with pagination None when unpaged."""
    order_sql = f" ORDER BY {list_params.order_by}"
    if list_params.page is None:
        return db.fetch_all(select_sql + from_sql + order_sql, params), None

    total = db.fetch_one("SELECT COUNT(*) AS total" + from_sql, params)["total"]
    offset = (list_params.page - 1) * list_params.page_size
    rows = db.fetch_all(
        select_sql + from_sql + order_sql + " LIMIT %s OFFSET %s",
        (*params, list_params.page_size, offset),
    )
    pagination = {
        "page": list_params.page,
        "page_size": list_params.page_size,
        "total": total,
        "total_pages": max(1, math.ceil(total / list_params.page_size)),
    }
    return rows, pagination
