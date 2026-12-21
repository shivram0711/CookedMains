"""Offline Golden Evaluation Harness for CookedMains Mains Evaluator.

Runs deterministic graders against frozen dataset_manifest.json cases through
evaluator_engine.normalize_evaluation_data() to catch regressions in rubric math,
domain-leak prevention, diagram relevance gating, node readability, and Hindi fidelity
before deploying changes to Render.
"""

from __future__ import annotations

import copy
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Tuple

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from evaluator_engine import normalize_evaluation_data  # noqa: E402

MANIFEST_PATH = Path(__file__).resolve().parent / "dataset_manifest.json"
REPORT_PATH = Path(__file__).resolve().parent / "last_eval_report.json"


def grade_rubric_math(result: Dict[str, Any], max_marks: int) -> Tuple[bool, str]:
    """Verify rubric sub-scores sum cleanly to overall_score and stay within max_marks."""
    overall = float(result.get("overall_score") or 0.0)
    rubric = result.get("rubric_scores") or {}
    keys = ["intro_score", "core_demand_score", "value_add_score", "presentation_score", "conclusion_score"]
    sub_sum = sum(float(rubric.get(k) or 0.0) for k in keys)
    if overall < 0 or overall > max_marks:
        return False, f"overall_score {overall} out of bounds [0, {max_marks}]"
    if abs(sub_sum - overall) > 0.25:
        return False, f"rubric sub-scores sum ({sub_sum}) != overall_score ({overall})"
    return True, f"sum={sub_sum} == overall={overall}/{max_marks}"


def grade_zero_domain_leaks(result: Dict[str, Any], forbidden_terms: List[str]) -> Tuple[bool, str]:
    """Ensure out-of-domain or boilerplate leaks do not appear in contemporary examples."""
    ca = result.get("current_affairs_value_add") or {}
    blob = json.dumps(
        {
            "current_example_insertion": ca.get("current_example_insertion"),
            "current_examples": ca.get("current_examples"),
            "high_yield_data_reports": ca.get("high_yield_data_reports"),
        },
        ensure_ascii=False,
    ).lower()
    hits = [term for term in forbidden_terms if term.lower() in blob]
    if hits:
        return False, f"leaked forbidden terms: {hits}"
    return True, "no domain leaks"


def grade_diagram_gate(result: Dict[str, Any], expectations: Dict[str, Any]) -> Tuple[bool, str]:
    """Check diagram_recommendation.is_recommended matches expected gating policy."""
    diag = (result.get("current_affairs_value_add") or {}).get("diagram_recommendation") or {}
    is_rec = bool(diag.get("is_recommended"))
    if "expected_diagram_recommended" in expectations:
        expected = bool(expectations["expected_diagram_recommended"])
        if is_rec != expected:
            return False, f"is_recommended={is_rec}, expected={expected} (reason={diag.get('not_recommended_reason')})"
        return True, f"is_recommended={is_rec} (exact match)"
    if expectations.get("expected_diagram_allowed") is False and is_rec:
        return False, "diagram was recommended when disallowed"
    return True, f"is_recommended={is_rec} (allowed)"


def grade_diagram_readability(result: Dict[str, Any]) -> Tuple[bool, str]:
    """When a diagram is recommended, verify node labels exist and stay exam-hall concise."""
    diag = (result.get("current_affairs_value_add") or {}).get("diagram_recommendation") or {}
    if not diag.get("is_recommended"):
        return True, "skipped (visual not recommended)"
    diag_type = str(diag.get("diagram_type") or "")
    if diag_type == "comparison":
        cols = diag.get("comparison_columns") or []
        if len(cols) < 2:
            return False, "comparison diagram missing 2 columns"
        return True, f"comparison columns={len(cols)}"
    nodes = diag.get("nodes") or []
    if not nodes:
        return False, "is_recommended=True but nodes list is empty"
    long_labels = [
        str(n.get("label") or "")
        for n in nodes
        if isinstance(n, dict) and len(str(n.get("label") or "").split()) > 6
    ]
    if long_labels:
        return False, f"node labels too wordy (>6 words): {long_labels}"
    return True, f"type={diag_type}, nodes={len(nodes)}"


def grade_language_fidelity(result: Dict[str, Any], medium: str) -> Tuple[bool, str]:
    """Ensure Hindi-medium evaluations preserve Devanagari output in key value-add fields."""
    if medium.lower() != "hindi":
        return True, "english medium"
    ca = result.get("current_affairs_value_add") or {}
    text_sample = json.dumps(
        {
            "insertion": (ca.get("current_example_insertion") or {}).get("recommended_insertion"),
            "diagram_title": (ca.get("diagram_recommendation") or {}).get("title"),
        },
        ensure_ascii=False,
    )
    if not re.search(r"[\u0900-\u097F]", text_sample):
        return False, "missing Devanagari script in Hindi evaluation output"
    return True, "Devanagari preserved"


def run_offline_suite(manifest_path: Path = MANIFEST_PATH) -> Dict[str, Any]:
    """Run all manifest cases through normalize_evaluation_data and grade outputs."""
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    cases = manifest.get("cases", [])
    case_reports: List[Dict[str, Any]] = []
    passed_count = 0

    for case in cases:
        cid = case["id"]
        raw = copy.deepcopy(case["raw_eval"])
        normalized = normalize_evaluation_data(
            raw,
            max_marks=int(case["max_marks"]),
            question=case["question"],
            paper=case["paper"],
            medium=case.get("medium", "english"),
        )
        expectations = case.get("expectations") or {}

        checks = {
            "rubric_math": grade_rubric_math(normalized, int(case["max_marks"])),
            "zero_domain_leaks": grade_zero_domain_leaks(normalized, expectations.get("forbidden_terms", [])),
            "diagram_gate": grade_diagram_gate(normalized, expectations),
            "diagram_readability": grade_diagram_readability(normalized),
            "language_fidelity": grade_language_fidelity(normalized, case.get("medium", "english")),
        }

        all_ok = all(ok for ok, _ in checks.values())
        if all_ok:
            passed_count += 1

        case_reports.append(
            {
                "id": cid,
                "paper": case["paper"],
                "passed": all_ok,
                "checks": {name: {"passed": ok, "detail": detail} for name, (ok, detail) in checks.items()},
            }
        )

    return {
        "manifest_version": manifest.get("manifest_version"),
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "total_cases": len(cases),
        "passed_cases": passed_count,
        "failed_cases": len(cases) - passed_count,
        "results": case_reports,
    }


def main() -> int:
    report = run_offline_suite()
    REPORT_PATH.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")

    print(f"=== CookedMains Offline Golden Eval Report (v{report['manifest_version']}) ===")
    print(f"Passed: {report['passed_cases']}/{report['total_cases']} | Failed: {report['failed_cases']}")
    for item in report["results"]:
        status = "PASS" if item["passed"] else "FAIL"
        print(f"\n[{status}] {item['id']} ({item['paper']})")
        for cname, cdata in item["checks"].items():
            mark = "ok" if cdata["passed"] else "FAIL"
            print(f"  - {cname}: [{mark}] {cdata['detail']}")

    return 0 if report["failed_cases"] == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
