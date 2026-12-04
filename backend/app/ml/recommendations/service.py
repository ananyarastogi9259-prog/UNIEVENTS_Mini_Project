"""Personalized event ranking using TF-IDF and cosine similarity."""
from __future__ import annotations
from collections import Counter
from typing import Iterable

def recommend_events(events: list[dict], interests: list[str], seed_texts: list[str], limit: int = 10) -> list[dict]:
    if not events:
        return []
    profile = " ".join([*interests, *seed_texts]).strip()
    if not profile:
        ordered = sorted(events, key=lambda item: (-item.get("registered_count", 0), item.get("start_at", "")))
        return [{**event, "reason": "Popular upcoming event"} for event in ordered[:limit]]
    try:
        from sklearn.feature_extraction.text import TfidfVectorizer
        from sklearn.metrics.pairwise import cosine_similarity
        documents = [str(e.get("search_text", "")) for e in events] + [profile]
        matrix = TfidfVectorizer(stop_words="english", ngram_range=(1, 2)).fit_transform(documents)
        scores = cosine_similarity(matrix[-1], matrix[:-1]).ravel()
        ranked = sorted(zip(events, scores), key=lambda pair: (float(pair[1]), pair[0].get("start_at", "")), reverse=True)
        result = []
        for event, score in ranked[:limit]:
            reason = "Matches your interests" if score > 0 else "Upcoming event you may like"
            result.append({**event, "reason": reason})
        return result
    except ValueError:
        return [{**event, "reason": "Upcoming event you may like"} for event in events[:limit]]
