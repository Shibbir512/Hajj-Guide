#!/usr/bin/env python3
"""
Automated Monthly Alkawsar Fatwa Sync & Taxonomy Pipeline.

Discovers newly published Q&A fatwas from https://www.alkawsar.com/bn/qa/answers/
(strictly diffing against existing numeric detail IDs in `src/data/fatwas_data.json`),
fetches verbatim Question/Answer/topics politely with soft-block protection,
classifies them against the locked NFC taxonomy schema (`scripts/pipeline/taxonomy_schema.json`)
using deterministic FAST_TRACK rules + Gemini (`gemini-3.5-flash-lite`),
auto-recovers Alkawsar mis-tags via unlocked CATEGORY_AND_SUBCATEGORY reclassification,
and updates `src/data/fatwas_data.json` cleanly when `--apply` is passed.

Usage:
  python scripts/pipeline/sync_monthly_fatwas.py --dry-run
  python scripts/pipeline/sync_monthly_fatwas.py --dry-run --months 2
  python scripts/pipeline/sync_monthly_fatwas.py --apply --months 2
"""

from __future__ import annotations

import argparse
import json
import os
import random
import re
import sys
import time
import unicodedata
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import requests
from bs4 import BeautifulSoup, Tag
from dotenv import load_dotenv

PIPELINE_DIR = Path(__file__).resolve().parent
ROOT_DIR = PIPELINE_DIR.parents[1]
DATA_PATH = ROOT_DIR / "src" / "data" / "fatwas_data.json"
SCHEMA_PATH = PIPELINE_DIR / "taxonomy_schema.json"
SUMMARY_PATH = PIPELINE_DIR / "last_sync_summary.md"

ARCHIVE_URL = "https://www.alkawsar.com/bn/qa/answers/"
BASE_URL = "https://www.alkawsar.com"
USER_AGENT = (
    "HajjGuideMonthlySync/1.0 "
    "(+https://fatwa-alkawsar.netlify.app; polite read-only sync)"
)
DETAIL_ID_RE = re.compile(r"/qa/answers/detail/(\d+)/?")
CANONICAL_LINK_FMT = "https://www.alkawsar.com/bn/qa/answers/detail/{fid}/"


def nfc(text: str) -> str:
    return unicodedata.normalize("NFC", str(text or "")).strip()


def normalize_ws(text: str) -> str:
    return re.sub(r"\s+", " ", nfc(text)).strip()


def extract_detail_id(link: str) -> str:
    m = DETAIL_ID_RE.search(str(link or "").strip())
    return m.group(1) if m else ""


def load_api_key() -> str:
    for env_file in [ROOT_DIR / ".env", ROOT_DIR / ".env.local"]:
        if env_file.exists():
            load_dotenv(env_file, override=False)
    return os.environ.get("GEMINI_API_KEY", "").strip()


def recent_year_months(latest_year: int, latest_month: int, count: int) -> list[tuple[int, int]]:
    y, m = latest_year, latest_month
    out: list[tuple[int, int]] = []
    for _ in range(max(1, count)):
        out.append((y, m))
        m -= 1
        if m == 0:
            m = 12
            y -= 1
    return out


def polite_get(
    session: requests.Session,
    url: str,
    params: dict[str, str] | None = None,
    timeout: float = 20.0,
    max_retries: int = 4,
) -> requests.Response | None:
    delay = 2.0
    for attempt in range(max_retries + 1):
        try:
            resp = session.get(url, params=params, timeout=timeout)
            if resp.status_code == 200:
                resp.encoding = resp.apparent_encoding or "utf-8"
                return resp
            if resp.status_code == 404 or (400 <= resp.status_code < 500 and resp.status_code != 429):
                print(f"  [WARN] HTTP {resp.status_code} for {url} params={params}", file=sys.stderr)
                return None
            if attempt < max_retries:
                wait = delay + random.uniform(0.2, 0.8)
                print(f"  [WARN] HTTP {resp.status_code} for {url}; retrying in {wait:.1f}s...", file=sys.stderr)
                time.sleep(wait)
                delay = min(45.0, delay * 2)
            else:
                print(f"  [ERR] HTTP {resp.status_code} persisted for {url}", file=sys.stderr)
                return None
        except requests.RequestException as exc:
            if attempt < max_retries:
                wait = delay + random.uniform(0.2, 0.8)
                print(f"  [WARN] Network error ({exc}) for {url}; retrying in {wait:.1f}s...", file=sys.stderr)
                time.sleep(wait)
                delay = min(45.0, delay * 2)
            else:
                print(f"  [ERR] Failed {url}: {exc}", file=sys.stderr)
                return None
    return None


def extract_ids_from_archive(html: str) -> list[str]:
    soup = BeautifulSoup(html, "html.parser")
    seen: set[str] = set()
    ids: list[str] = []
    for a in soup.find_all("a", href=True):
        m = DETAIL_ID_RE.search(a["href"])
        if m:
            fid = m.group(1)
            if fid not in seen:
                seen.add(fid)
                ids.append(fid)
    return ids


def discover_new_fatwas(
    session: requests.Session,
    existing_ids: set[str],
    months: int,
    delay_sec: float = 1.2,
) -> list[tuple[str, int, int]]:
    """
    Checks the latest `months` archive pages on alkawsar.com/bn/qa/answers/
    and returns strictly new (detail_id, year, month) tuples sorted oldest-first.
    """
    resp = polite_get(session, ARCHIVE_URL)
    if resp is None:
        raise RuntimeError(f"Could not fetch archive index: {ARCHIVE_URL}")

    soup = BeautifulSoup(resp.text, "html.parser")
    sel_y = soup.select_one("select[name=year] option[selected]")
    sel_m = soup.select_one("select[name=month] option[selected]")
    now = datetime.now(timezone.utc)
    latest_year = int(sel_y["value"]) if sel_y and sel_y.get("value", "").isdigit() else now.year
    latest_month = int(sel_m["value"]) if sel_m and sel_m.get("value", "").isdigit() else now.month

    targets = recent_year_months(latest_year, latest_month, months)
    print(f"Archive latest detected: {latest_year}-{latest_month:02d} | Checking months: {targets}")

    discovered: dict[str, tuple[str, int, int]] = {}
    for idx, (y, m) in enumerate(targets):
        if idx == 0:
            html = resp.text
        else:
            time.sleep(delay_sec + random.uniform(0.0, 0.3))
            r_month = polite_get(session, ARCHIVE_URL, params={"year": str(y), "month": f"{m:02d}"})
            if r_month is None:
                continue
            html = r_month.text

        month_ids = extract_ids_from_archive(html)
        new_in_month = [fid for fid in month_ids if fid not in existing_ids and fid not in discovered]
        print(f"  {y}-{m:02d}: found {len(month_ids)} total IDs | {len(new_in_month)} new")
        for fid in new_in_month:
            discovered[fid] = (fid, y, m)

    # Sort oldest-first to match src/data/fatwas_data.json ordering
    return sorted(discovered.values(), key=lambda t: (t[1], t[2], int(t[0])))


def is_valid_detail_page(soup: BeautifulSoup) -> bool:
    spc = soup.find("div", class_="lx-single-post-content")
    if spc is None:
        return False
    if spc.find("div", class_="post-title") is not None:
        return True
    for h4 in spc.find_all("h4"):
        txt = normalize_ws(h4.get_text(" ", strip=True))
        if "প্রশ্ন" in txt or "উত্তর" in txt:
            return True
    return False


def extract_section_text(start_h4: Tag) -> str:
    """
    Collects verbatim text of sibling elements after a Question/Answer <h4>
    until the next <h4>, <blockquote>, or <div class="tags">.
    """
    parts: list[str] = []
    for sib in start_h4.find_next_siblings():
        if not isinstance(sib, Tag):
            continue
        if sib.name in ("h4", "blockquote"):
            break
        if sib.name == "div" and "tags" in (sib.get("class") or []):
            break
        txt = normalize_ws(sib.get_text(" ", strip=True))
        if txt:
            parts.append(txt)
    return "\n\n".join(parts).strip() if len(parts) > 1 else (parts[0] if parts else "")


def fetch_detail_record(
    session: requests.Session,
    fid: str,
    year: int,
    month: int,
    max_retries: int = 4,
) -> dict[str, Any] | None:
    url = CANONICAL_LINK_FMT.format(fid=fid)
    delay = 2.0
    for attempt in range(max_retries + 1):
        resp = polite_get(session, url, max_retries=2)
        if resp is None:
            return None
        soup = BeautifulSoup(resp.text, "html.parser")
        if not is_valid_detail_page(soup):
            if attempt < max_retries:
                print(f"  [WARN] Soft-block / unexpected layout on ID {fid}; retrying in {delay:.1f}s...", file=sys.stderr)
                time.sleep(delay)
                delay *= 2
                continue
            print(f"  [ERR] Unexpected layout persisted for ID {fid}", file=sys.stderr)
            return None

        spc = soup.find("div", class_="lx-single-post-content")
        assert spc is not None

        q_h4 = None
        a_h4 = None
        for h4 in spc.find_all("h4", recursive=False):
            label = normalize_ws(h4.get_text(" ", strip=True))
            if "প্রশ্ন" in label and q_h4 is None:
                q_h4 = h4
            elif "উত্তর" in label and a_h4 is None:
                a_h4 = h4

        question = extract_section_text(q_h4) if q_h4 else ""
        answer = extract_section_text(a_h4) if a_h4 else ""

        # Extract ALL <a> topics from div.tags
        raw_topics: list[str] = []
        seen_t: set[str] = set()
        for tags_div in spc.find_all("div", class_="tags"):
            for a in tags_div.find_all("a"):
                t = normalize_ws(a.get_text(" ", strip=True))
                if t and "প্রসঙ্গ" not in t and t not in seen_t:
                    seen_t.add(t)
                    raw_topics.append(t)

        if not question or not answer:
            print(f"  [WARN] Missing question/answer text for ID {fid} (q_len={len(question)}, a_len={len(answer)})", file=sys.stderr)
            return None

        return {
            "id": fid,
            "Year": year,
            "Month": month,
            "Question": question,
            "Answer": answer,
            "Link": url,
            "raw_topics": raw_topics,
        }
    return None


def classify_items(
    items: list[dict[str, Any]],
    schema: dict[str, Any],
    model_name: str,
) -> tuple[list[dict[str, Any]], list[str]]:
    cats: dict[str, list[str]] = schema["categories"]
    topic_map: dict[str, str] = {nfc(k): nfc(v) for k, v in schema["topic_to_category_map"].items()}
    fast_track: dict[str, dict[str, str]] = {nfc(k): v for k, v in schema["fast_track_single_topic_rules"].items()}

    t_bibidho = nfc("বিবিধ")
    t_mannat = nfc("মান্নত-কসম-কাফফারা")
    unknown_topics: set[str] = set()

    results_by_id: dict[str, dict[str, Any]] = {}
    api_queue: list[dict[str, Any]] = []

    for it in items:
        fid = it["id"]
        raw_topics = [nfc(t) for t in it.get("raw_topics", []) if nfc(t)]
        for t in raw_topics:
            if t not in topic_map:
                unknown_topics.add(t)

        # 1. Deterministic FAST_TRACK rules
        if len(raw_topics) == 1 and raw_topics[0] in fast_track:
            rule = fast_track[raw_topics[0]]
            results_by_id[fid] = {
                "category": rule["category"],
                "subcategory": rule["subcategory"],
                "confidence": "deterministic",
                "needs_review": False,
                "source": "FAST_TRACK",
                "note": f"fast_track:{raw_topics[0]}",
            }
            continue

        # 2. Decide SUBCATEGORY_ONLY vs CATEGORY_AND_SUBCATEGORY
        mode = "CATEGORY_AND_SUBCATEGORY"
        locked_category = None
        if raw_topics and raw_topics != [t_bibidho] and t_mannat not in raw_topics:
            effective = [t for t in raw_topics if t != t_bibidho] if (len(raw_topics) > 1 and t_bibidho in raw_topics) else raw_topics
            if all(t in topic_map for t in effective):
                candidates = list(dict.fromkeys(topic_map[t] for t in effective))
                if len(candidates) == 1:
                    mode = "SUBCATEGORY_ONLY"
                    locked_category = candidates[0]

        api_queue.append({**it, "mode": mode, "locked_category": locked_category})

    if api_queue:
        api_key = load_api_key()
        if not api_key:
            raise RuntimeError("GEMINI_API_KEY is required to classify non-FAST_TRACK new fatwas.")
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)
        taxonomy_json = json.dumps(cats, ensure_ascii=False, indent=2)

        def call_gemini(batch: list[dict[str, Any]], unlocked: bool = False) -> list[dict[str, Any]]:
            payload = [
                {
                    "id": b["id"],
                    "mode": "CATEGORY_AND_SUBCATEGORY" if unlocked else b["mode"],
                    "locked_category": None if unlocked else b["locked_category"],
                    "alkawsar_topics": b["raw_topics"],
                    "question": b["Question"],
                    "answer_preview": b["Answer"][:700],
                }
                for b in batch
            ]
            prompt = f"""You are an expert Hanafi fiqh librarian classifying Bengali Islamic fatwas from Monthly Al-Kawsar.
You MUST assign each fatwa strictly from the locked NFC Bengali JSON taxonomy below:

{taxonomy_json}

Rules:
1. If `mode` is `"SUBCATEGORY_ONLY"`, you MUST set `"category"` to the exact `"locked_category"` and pick the single best allowed `"subcategory"`.
2. If `mode` is `"CATEGORY_AND_SUBCATEGORY"`, pick the single best `"category"` and allowed `"subcategory"` from the question and answer_preview.
3. For `মান্নত-কসম-কাফফারা`: Ramadan fast kaffarah & vowed fasts stay in `রোজা`; general nadhr/qasam/kaffarah go to `দোয়া ও আমল` > `মান্নত, কসম ও কাফফারা`.
4. Copy the EXACT NFC Bengali strings verbatim from the JSON taxonomy arrays (including commas inside names).
5. Return ONLY a JSON array:
   `[{{"id": "...", "category": "...", "subcategory": "...", "confidence": "high"|"medium"|"low", "note": "short reason"}}]`

Input fatwas:
{json.dumps(payload, ensure_ascii=False)}
"""
            delay = 3.0
            for attempt in range(5):
                try:
                    resp = client.models.generate_content(
                        model=model_name,
                        contents=prompt,
                        config=types.GenerateContentConfig(
                            response_mime_type="application/json",
                            temperature=0.0,
                        ),
                    )
                    parsed = json.loads((resp.text or "").strip())
                    if isinstance(parsed, list):
                        return parsed
                except Exception as exc:
                    print(f"  [WARN] Gemini error (attempt {attempt+1}): {exc}", file=sys.stderr)
                time.sleep(delay + random.uniform(0.2, 1.0))
                delay = min(45.0, delay * 2)
            return []

        batch_size = 20
        unlock_retry: list[dict[str, Any]] = []
        for start in range(0, len(api_queue), batch_size):
            batch = api_queue[start : start + batch_size]
            parsed = call_gemini(batch, unlocked=False)
            by_resp = {str(o.get("id", "")).strip(): o for o in parsed if isinstance(o, dict)}
            for b in batch:
                fid = b["id"]
                obj = by_resp.get(fid)
                if not obj:
                    unlock_retry.append(b)
                    continue
                cat = nfc(obj.get("category", ""))
                sub = nfc(obj.get("subcategory", ""))
                conf = str(obj.get("confidence", "medium")).strip().lower()
                if conf not in ("high", "medium", "low"):
                    conf = "medium"
                note = str(obj.get("note", "")).strip()

                schema_ok = cat in cats and sub in cats[cat]
                lock_ok = (b["mode"] != "SUBCATEGORY_ONLY") or (cat == b["locked_category"])
                if not schema_ok or not lock_ok or (b["mode"] == "SUBCATEGORY_ONLY" and conf == "low"):
                    unlock_retry.append(b)
                    continue
                results_by_id[fid] = {
                    "category": cat,
                    "subcategory": sub,
                    "confidence": conf,
                    "needs_review": conf == "low",
                    "source": f"GEMINI:{b['mode']}",
                    "note": note,
                }

        # Auto-recover Alkawsar mis-tags in unlocked CATEGORY_AND_SUBCATEGORY mode
        if unlock_retry:
            print(f"  Re-classifying {len(unlock_retry)} item(s) in unlocked mode (potential Alkawsar mis-tags)...")
            parsed_u = call_gemini(unlock_retry, unlocked=True)
            by_u = {str(o.get("id", "")).strip(): o for o in parsed_u if isinstance(o, dict)}
            for b in unlock_retry:
                fid = b["id"]
                obj = by_u.get(fid) or {}
                cat = nfc(obj.get("category", ""))
                sub = nfc(obj.get("subcategory", ""))
                if cat in cats and sub in cats[cat]:
                    results_by_id[fid] = {
                        "category": cat,
                        "subcategory": sub,
                        "confidence": str(obj.get("confidence", "medium")).strip().lower(),
                        "needs_review": True,
                        "source": "GEMINI:UNLOCKED_RECOVERY",
                        "note": str(obj.get("note", "")).strip(),
                    }
                else:
                    # Safe fallback to miscellaneous if Gemini failed twice
                    results_by_id[fid] = {
                        "category": "বিবিধ (অন্যান্য)",
                        "subcategory": "সাধারণ",
                        "confidence": "low",
                        "needs_review": True,
                        "source": "FALLBACK",
                        "note": "Needs manual review",
                    }

    final_records = []
    for it in items:
        fid = it["id"]
        cls = results_by_id[fid]
        final_records.append({**it, **cls})

    return final_records, sorted(unknown_topics)


def write_summary_md(
    records: list[dict[str, Any]],
    unknown_topics: list[str],
    applied: bool,
    months_checked: int,
) -> None:
    lines = [
        f"# Monthly Alkawsar Fatwa Sync Summary ({datetime.now(timezone.utc).strftime('%Y-%m-%d')})",
        "",
        f"- **Mode:** `{'APPLY' if applied else 'DRY-RUN'}`",
        f"- **Archive months checked:** `{months_checked}`",
        f"- **New fatwas found:** `{len(records)}`",
        f"- **Needs manual review:** `{sum(1 for r in records if r.get('needs_review'))}`",
        f"- **Unknown Alkawsar topics:** `{unknown_topics if unknown_topics else 'None'}`",
        "",
    ]
    if records:
        lines.extend([
            "| ID | Year/Month | Question Snippet | Category > Subcategory | Confidence | Review? |",
            "|---:|:---:|---|---|:---:|:---:|",
        ])
        for r in records:
            q_snip = normalize_ws(r["Question"])[:80].replace("|", "/")
            review_flag = "YES" if r.get("needs_review") else "No"
            lines.append(
                f"| `{r['id']}` | `{r['Year']}/{r['Month']:02d}` | {q_snip} | "
                f"{r['category']} > {r['subcategory']} | `{r['confidence']}` | {review_flag} |"
            )
    SUMMARY_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")


def verify_post_update(before: list[dict[str, Any]], after: list[dict[str, Any]], schema: dict[str, Any]) -> None:
    cats = schema["categories"]
    ids = [extract_detail_id(d.get("Link", "")) for d in after]
    assert len(ids) == len(set(ids)), "Duplicate detail IDs detected after sync!"
    assert len(after) >= len(before), "Dataset shrank after sync!"

    # Ensure every original item's immutable fields are byte-identical
    for idx, orig in enumerate(before):
        cur = after[idx]
        for k in ("Year", "Month", "Question", "Answer", "Link"):
            assert orig[k] == cur[k], f"Prior record mutated at index {idx} field {k}"

    # Ensure all items are 100% NFC & schema-valid
    for d in after:
        c = d.get("Category", "")
        s = d.get("Subcategory", "")
        assert c == nfc(c) and s == nfc(s), f"Non-NFC category/subcategory on {d.get('Link')}"
        assert c in cats and s in cats[c], f"Invalid schema pair {c!r} > {s!r} on {d.get('Link')}"


def main() -> None:
    parser = argparse.ArgumentParser(description="Monthly Alkawsar Fatwa Sync & Taxonomy Pipeline")
    mode_group = parser.add_mutually_exclusive_group(required=True)
    mode_group.add_argument("--dry-run", action="store_true", help="Discover and preview without modifying fatwas_data.json")
    mode_group.add_argument("--apply", action="store_true", help="Fetch, classify, verify, and append new fatwas")
    parser.add_argument("--months", type=int, default=2, help="Number of latest archive months to check (default: 2)")
    parser.add_argument("--delay", type=float, default=1.2, help="Polite delay between detail requests in seconds")
    parser.add_argument("--model", type=str, default="gemini-3.5-flash-lite", help="Gemini model name")
    parser.add_argument("--max-new", type=int, default=0, help="Optional cap on new fatwas processed (0 = all discovered)")
    args = parser.parse_args()

    with open(DATA_PATH, "r", encoding="utf-8") as f:
        existing_data: list[dict[str, Any]] = json.load(f)
    with open(SCHEMA_PATH, "r", encoding="utf-8") as f:
        schema = json.load(f)

    existing_ids = {extract_detail_id(d.get("Link", "")) for d in existing_data if extract_detail_id(d.get("Link", ""))}
    print(f"Loaded {len(existing_data)} existing fatwas ({len(existing_ids)} unique IDs).")

    session = requests.Session()
    session.headers.update({"User-Agent": USER_AGENT})

    new_targets = discover_new_fatwas(session, existing_ids, months=args.months, delay_sec=args.delay)
    if args.max_new > 0:
        new_targets = new_targets[: args.max_new]

    if not new_targets:
        print("No new fatwas found. Everything is up to date.")
        write_summary_md([], [], applied=args.apply, months_checked=args.months)
        return

    print(f"Discovered {len(new_targets)} new fatwa(s) to fetch.")
    if args.dry_run and not args.max_new:
        # In dry-run without explicit cap, sample up to 3 detail pages to verify parser cleanly without hammering
        sample_targets = new_targets[:3]
        print(f"[DRY-RUN] Fetching {len(sample_targets)} sample detail page(s) to verify parser...")
    else:
        sample_targets = new_targets

    fetched: list[dict[str, Any]] = []
    for idx, (fid, y, m) in enumerate(sample_targets, 1):
        if idx > 1:
            time.sleep(max(1.0, args.delay) + random.uniform(0.0, 0.3))
        rec = fetch_detail_record(session, fid, y, m)
        if rec is not None:
            fetched.append(rec)
            print(f"  [{idx}/{len(sample_targets)}] ID={fid} ({y}/{m:02d}) topics={rec['raw_topics']} q_len={len(rec['Question'])} a_len={len(rec['Answer'])}")

    if args.dry_run:
        # Print dry-run summary without touching fatwas_data.json or requiring Gemini API key
        unknown = sorted({nfc(t) for r in fetched for t in r["raw_topics"] if nfc(t) not in schema["topic_to_category_map"]})
        print(f"\n[DRY-RUN COMPLETE] Total newly discovered IDs: {len(new_targets)} | Sample parsed: {len(fetched)} | Unknown topics in sample: {unknown}")
        preview_records = [
            {
                **r,
                "category": "(dry-run skipped)",
                "subcategory": "(dry-run skipped)",
                "confidence": "dry-run",
                "needs_review": False,
            }
            for r in fetched
        ]
        write_summary_md(preview_records, unknown, applied=False, months_checked=args.months)
        return

    if not fetched:
        print("No valid new fatwas fetched.")
        return

    classified, unknown_topics = classify_items(fetched, schema, model_name=args.model)

    new_entries = [
        {
            "Year": r["Year"],
            "Month": r["Month"],
            "Question": r["Question"],
            "Answer": r["Answer"],
            "Category": r["category"],
            "Link": r["Link"],
            "Subcategory": r["subcategory"],
        }
        for r in classified
    ]

    # Append oldest-first to preserve dataset ordering
    updated_data = existing_data + new_entries
    verify_post_update(existing_data, updated_data, schema)

    tmp_path = DATA_PATH.with_suffix(".json.tmp")
    with open(tmp_path, "w", encoding="utf-8") as f:
        json.dump(updated_data, f, ensure_ascii=False, indent=2)
    tmp_path.replace(DATA_PATH)

    write_summary_md(classified, unknown_topics, applied=True, months_checked=args.months)
    print(f"[APPLY COMPLETE] Appended {len(new_entries)} new fatwas (new total: {len(updated_data)}). Summary -> {SUMMARY_PATH}")


if __name__ == "__main__":
    main()
