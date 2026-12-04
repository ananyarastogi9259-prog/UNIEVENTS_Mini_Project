"""Organizer performance report service."""
from app.ml.performance_analyzer.service import analyze_events

def build_performance_report(history:list[dict],upcoming:list[dict],minimum_history:int)->dict:
    return analyze_events(history,upcoming,minimum_history)
