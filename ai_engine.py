"""
InvestiAI - AI Engine
Provides AI-powered analysis, entity extraction, and case summarization.
Uses the Anthropic API via the internal proxy.
"""

import json
import re
import requests


ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages"
MODEL = "claude-sonnet-4-6"
MAX_TOKENS = 1024


def _call_claude(system_prompt: str, user_message: str) -> str:
    """Internal helper to call the Anthropic API."""
    payload = {
        "model": MODEL,
        "max_tokens": MAX_TOKENS,
        "system": system_prompt,
        "messages": [{"role": "user", "content": user_message}]
    }
    try:
        resp = requests.post(
            ANTHROPIC_API_URL,
            json=payload,
            headers={"Content-Type": "application/json"},
            timeout=30
        )
        resp.raise_for_status()
        data = resp.json()
        return data["content"][0]["text"]
    except Exception as e:
        return f"[AI Engine Error: {str(e)}]"


def analyze_case(case_data: dict) -> dict:
    """
    Analyze a case and return structured AI insights.
    Returns a dict with keys: summary, entities, missing_evidence, risk_level, recommendations.
    """
    system = (
        "You are InvestiAI, an expert cyber-crime investigation AI assistant for Indian law enforcement. "
        "Respond ONLY with a valid JSON object. No markdown, no preamble. "
        "Keys required: summary (string), entities (list of {type, value}), "
        "missing_evidence (list of strings), risk_level (High/Medium/Low), "
        "recommendations (list of strings)."
    )
    user = (
        f"Analyze this investigation case:\n"
        f"Case ID: {case_data.get('case_id', 'N/A')}\n"
        f"Crime Type: {case_data.get('crime_type', 'N/A')}\n"
        f"Description: {case_data.get('description', 'No description provided.')}\n"
        f"Location: {case_data.get('location', 'N/A')}\n"
        f"Status: {case_data.get('status', 'N/A')}\n"
        f"Evidence Count: {case_data.get('evidence_count', 0)}\n"
        f"Suspect Count: {case_data.get('suspect_count', 0)}\n"
    )
    raw = _call_claude(system, user)
    try:
        cleaned = re.sub(r"```json|```", "", raw).strip()
        return json.loads(cleaned)
    except Exception:
        return {
            "summary": raw,
            "entities": [],
            "missing_evidence": ["Device forensic report", "Bank transaction logs"],
            "risk_level": "Medium",
            "recommendations": ["Gather additional digital evidence."]
        }


def chat_with_copilot(case_data: dict, conversation_history: list, user_message: str) -> str:
    """
    Investigation Copilot: multi-turn chat grounded in case context.
    """
    system = (
        "You are InvestiAI Copilot, an expert cyber-crime investigation assistant for Indian police. "
        "You help investigators by analyzing case data, suggesting investigative steps, "
        "identifying patterns, and generating professional reports. "
        "Be concise, professional, and use law-enforcement terminology. "
        "Always reference the provided case context in your responses."
        f"\n\nCase Context:\nCase ID: {case_data.get('case_id')}\n"
        f"Crime Type: {case_data.get('crime_type')}\n"
        f"Description: {case_data.get('description')}\n"
        f"Status: {case_data.get('status')}\n"
        f"Location: {case_data.get('location')}\n"
        f"Evidence Items: {case_data.get('evidence_count', 0)}\n"
        f"Suspects Identified: {case_data.get('suspect_count', 0)}"
    )

    messages = conversation_history + [{"role": "user", "content": user_message}]
    payload = {
        "model": MODEL,
        "max_tokens": MAX_TOKENS,
        "system": system,
        "messages": messages
    }
    try:
        resp = requests.post(
            ANTHROPIC_API_URL,
            json=payload,
            headers={"Content-Type": "application/json"},
            timeout=30
        )
        resp.raise_for_status()
        return resp.json()["content"][0]["text"]
    except Exception as e:
        return f"Copilot unavailable: {str(e)}"


def generate_investigation_report(case_data: dict, evidence_list: list, suspect_list: list) -> str:
    """
    Generate a full formal investigation report.
    """
    system = (
        "You are InvestiAI, generating an official cybercrime investigation report "
        "for Indian law enforcement. Write in formal, professional language suitable "
        "for a court submission. Use sections: Executive Summary, Case Background, "
        "Evidence Analysis, Suspect Profile, Digital Footprint, Recommendations, Conclusion."
    )
    evidence_summary = "\n".join(
        [f"- {e.get('original_name', 'Unknown')} ({e.get('file_type', 'unknown')})" for e in evidence_list[:10]]
    )
    suspect_summary = "\n".join(
        [f"- {s.get('name', 'Unknown')} | Risk: {s.get('risk_level', 'N/A')}" for s in suspect_list]
    )
    user = (
        f"Generate investigation report for:\n"
        f"Case ID: {case_data.get('case_id')}\n"
        f"Crime Type: {case_data.get('crime_type')}\n"
        f"Description: {case_data.get('description')}\n"
        f"Location: {case_data.get('location')}\n"
        f"Status: {case_data.get('status')}\n"
        f"Evidence collected:\n{evidence_summary or 'None recorded'}\n"
        f"Suspects:\n{suspect_summary or 'None identified'}\n"
    )
    return _call_claude(system, user)


def extract_entities(text: str) -> list:
    """
    Extract named entities (phone, email, bank account, IP, etc.) from text.
    """
    system = (
        "You are an entity extraction AI for cybercrime investigations. "
        "Extract all entities from the given text. "
        "Respond ONLY with a JSON array of objects with keys: type, value, confidence. "
        "Types: phone, email, bank_account, ip_address, url, name, location, device_id. "
        "No markdown, no preamble."
    )
    raw = _call_claude(system, text)
    try:
        cleaned = re.sub(r"```json|```", "", raw).strip()
        return json.loads(cleaned)
    except Exception:
        return []
