from __future__ import annotations

from typing import Any, Iterable, Sequence

import numpy as np


def _safe_float(value: Any, default: float = 0.0) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def run_topsis(criteria: Sequence[Any], alternatives: Sequence[Any]) -> dict:
    """
    Run the TOPSIS algorithm.

    Parameters
    ----------
    criteria:
        Iterable of objects with attributes: name, weight, direction ('benefit' | 'cost').
    alternatives:
        Iterable of objects with attributes: name, scores (mapping criterion_name -> numeric).
    """
    if not criteria or not alternatives:
        return {"method": "TOPSIS", "alternatives": []}

    crit_names = [c.name for c in criteria]
    n_alt = len(alternatives)
    n_crit = len(criteria)

    # Build decision matrix (alternatives x criteria)
    matrix = np.zeros((n_alt, n_crit), dtype=float)
    for i, alt in enumerate(alternatives):
        for j, cname in enumerate(crit_names):
            matrix[i, j] = _safe_float(getattr(alt, "scores", {}).get(cname, 0.0))

    # Normalized weights
    weights = np.array([max(_safe_float(c.weight, 0.0), 0.0) for c in criteria], dtype=float)
    if weights.sum() <= 0:
        weights = np.ones_like(weights) / len(weights)
    else:
        weights = weights / weights.sum()

    # Normalize decision matrix (vector normalization)
    col_norms = np.linalg.norm(matrix, axis=0)
    col_norms[col_norms == 0] = 1.0
    normalized = matrix / col_norms

    # Weighted normalized matrix
    weighted = normalized * weights

    # Ideal best / worst
    dirs = [getattr(c, "direction", "benefit") for c in criteria]
    ideal_best = np.zeros(n_crit, dtype=float)
    ideal_worst = np.zeros(n_crit, dtype=float)

    for j in range(n_crit):
        col = weighted[:, j]
        if dirs[j] == "cost":
            ideal_best[j] = col.min()
            ideal_worst[j] = col.max()
        else:
            ideal_best[j] = col.max()
            ideal_worst[j] = col.min()

    # Distances to ideal best / worst
    d_plus = np.linalg.norm(weighted - ideal_best, axis=1)
    d_minus = np.linalg.norm(weighted - ideal_worst, axis=1)

    denom = d_plus + d_minus
    # If an alternative is identical to both ideal best and worst (or everything is equal),
    # denom becomes 0 which would otherwise produce NaNs and collapse to 0.0.
    # In that undefined case, treat all alternatives as equally close (0.5).
    with np.errstate(divide="ignore", invalid="ignore"):
        scores = np.where(denom == 0, 0.5, d_minus / denom)
        scores = np.nan_to_num(scores, nan=0.5)

    ranking_indices = scores.argsort()[::-1]  # descending
    alt_results = []
    for rank, idx in enumerate(ranking_indices, start=1):
        alt_results.append(
            {
                "name": getattr(alternatives[idx], "name", f"Alternative {idx + 1}"),
                "score": float(scores[idx]),
                "rank": int(rank),
            }
        )

    return {
        "method": "TOPSIS",
        "alternatives": alt_results,
    }


_RI_TABLE = {
    1: 0.0,
    2: 0.0,
    3: 0.58,
    4: 0.90,
    5: 1.12,
    6: 1.24,
    7: 1.32,
    8: 1.41,
    9: 1.45,
    10: 1.49,
}


def _compute_ahp_weights(n: int, comparisons: Iterable[Any]) -> tuple[np.ndarray, float]:
    """
    Compute AHP weights and consistency ratio from pairwise comparisons.

    comparisons:
        Iterable of objects with attributes: i, j, value (>0).
        Indices are 0-based.
    """
    if n <= 0:
        return np.array([], dtype=float), 0.0

    if not comparisons:
        w = np.ones(n, dtype=float) / n
        return w, 0.0

    A = np.ones((n, n), dtype=float)

    for c in comparisons:
        i = int(getattr(c, "i"))
        j = int(getattr(c, "j"))
        if i == j:
            continue
        v = max(_safe_float(getattr(c, "value", 1.0), 1.0e-9), 1.0e-9)
        if not (0 <= i < n and 0 <= j < n):
            continue
        A[i, j] = v
        A[j, i] = 1.0 / v

    eigvals, eigvecs = np.linalg.eig(A)
    idx = int(np.argmax(eigvals.real))
    lam_max = float(eigvals[idx].real)
    w = np.abs(eigvecs[:, idx].real)
    w = w / w.sum()

    if n > 2:
        ci = (lam_max - n) / (n - 1)
    else:
        ci = 0.0

    ri = _RI_TABLE.get(n, _RI_TABLE[max(_RI_TABLE)])
    cr = ci / ri if ri != 0 else 0.0

    return w.astype(float), float(cr)


def run_ahp(criteria: Sequence[Any], comparisons: Iterable[Any], alternatives: Sequence[Any]) -> dict:
    """
    Run an AHP-based weighted scoring model.

    criteria:
        Iterable of objects with attributes: name, direction ('benefit' | 'cost').
        The order defines index positions used in comparisons (0-based).
    comparisons:
        Iterable of pairwise comparison objects (i, j, value).
    alternatives:
        Iterable of objects with attributes: name, scores (mapping criterion_name -> numeric).
    """
    if not criteria or not alternatives:
        return {"method": "AHP", "criteria": [], "alternatives": [], "consistency_ratio": 0.0}

    n_crit = len(criteria)
    crit_names = [getattr(c, "name", f"C{i + 1}") for i, c in enumerate(criteria)]
    directions = [getattr(c, "direction", "benefit") for c in criteria]

    # If no pairwise comparisons are provided, prefer using user-provided numeric weights
    # (this matches the current UI).
    if not comparisons and any(hasattr(c, "weight") for c in criteria):
        raw = np.array([max(_safe_float(getattr(c, "weight", 0.0), 0.0), 0.0) for c in criteria], dtype=float)
        if raw.sum() > 0:
            weights = raw / raw.sum()
        else:
            weights = np.ones(n_crit, dtype=float) / n_crit
        cr = 0.0
    else:
        weights, cr = _compute_ahp_weights(n_crit, comparisons)
        if weights.size == 0:
            weights = np.ones(n_crit, dtype=float) / n_crit
            cr = 0.0

    n_alt = len(alternatives)
    matrix = np.zeros((n_alt, n_crit), dtype=float)
    for i, alt in enumerate(alternatives):
        for j, cname in enumerate(crit_names):
            matrix[i, j] = _safe_float(getattr(alt, "scores", {}).get(cname, 0.0))

    # Normalize scores per criterion (benefit/cost aware) for a simple weighted sum model.
    # Use min-max scaling so it works with any real values (including negatives).
    norm_matrix = np.zeros_like(matrix)
    for j in range(n_crit):
        col = matrix[:, j]
        if not col.size:
            norm_col = np.zeros_like(col)
        else:
            max_val = float(col.max())
            min_val = float(col.min())
            if max_val == min_val:
                # All alternatives are equal on this criterion; don't let it collapse to zeros.
                norm_col = np.ones_like(col)
            else:
                if directions[j] == "cost":
                    norm_col = (max_val - col) / (max_val - min_val)
                else:
                    norm_col = (col - min_val) / (max_val - min_val)
        norm_matrix[:, j] = norm_col

    scores = norm_matrix.dot(weights)
    ranking_indices = scores.argsort()[::-1]

    alt_results = []
    for rank, idx in enumerate(ranking_indices, start=1):
        alt_results.append(
            {
                "name": getattr(alternatives[idx], "name", f"Alternative {idx + 1}"),
                "score": float(scores[idx]),
                "rank": int(rank),
            }
        )

    crit_results = [
        {"name": crit_names[i], "weight": float(weights[i])} for i in range(n_crit)
    ]

    return {
        "method": "AHP",
        "criteria": crit_results,
        "alternatives": alt_results,
        "consistency_ratio": float(cr),
    }

