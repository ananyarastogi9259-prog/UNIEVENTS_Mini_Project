"""TF-IDF/cosine smart event search with deterministic empty-vocabulary fallback."""
from __future__ import annotations
from typing import Any

def rank_events(query: str, events: list[dict]) -> list[dict]:
    if not events:
        return []
    try:
        from sklearn.feature_extraction.text import TfidfVectorizer
        from sklearn.metrics.pairwise import cosine_similarity
        corpus = [str(item.get("search_text", "")) for item in events] + [query]
        matrix = TfidfVectorizer(stop_words="english", ngram_range=(1, 2)).fit_transform(corpus)
        scores = cosine_similarity(matrix[-1], matrix[:-1]).ravel()
        ranked = [(item, float(score)) for item, score in zip(events, scores) if score > 0]
        return [item for item, _score in sorted(ranked, key=lambda pair: pair[1], reverse=True)]
    except ValueError:
        words = set(query.casefold().split())
        ranked = [(item, len(words & set(str(item.get("search_text", "")).casefold().split()))) for item in events]
        return [item for item, score in sorted(ranked, key=lambda pair: pair[1], reverse=True) if score]
