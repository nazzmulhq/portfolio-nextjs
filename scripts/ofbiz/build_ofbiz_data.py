#!/usr/bin/env python3
"""
Builds structured static JSON content for /ofbiz routes from:
1. OFBiz_860_Tables_Deep_Architecture_and_Data_Dictionary_bn.md (all 17 domains, 860 tables, 9,061 fields)
2. QuickDB MCP PostgreSQL `ofbiz` schema JSON dump (`quickdb_schema_docs` output)
3. QuickDB MCP PostgreSQL `ofbiz_table_stats` export (live rows, total/table/index bytes)
4. Verified live PostgreSQL seed/rollup snapshots (`scripts/ofbiz/live_snapshots.json`)
"""

from __future__ import annotations

import json
import re
from pathlib import Path

MD_PATH = Path("/Users/nazmulhaque/Downloads/OFBiz_860_Tables_Deep_Architecture_and_Data_Dictionary_bn.md")
SCHEMA_DOC_PATH = Path(
    "/Users/nazmulhaque/.gemini/antigravity/brain/a8c489a5-8620-47c6-8208-1d34cf8d5f8e/.system_generated/steps/1756/output.txt"
)
STATS_PATH = Path(
    "/var/folders/3f/y65vdnf14mz4d1b8d6kc7llr0000gn/T/quickdb-visualizations/reports/ofbiz_table_stats-f4b5555d64.json"
)
ROOT = Path(__file__).resolve().parents[2]
LIVE_SNAPSHOT_PATH = ROOT / "scripts" / "ofbiz" / "live_snapshots.json"
OUT_DIR = ROOT / "src" / "content" / "ofbiz"
DOMAINS_OUT = OUT_DIR / "domains"


def load_schema_dump() -> dict[str, dict]:
    raw = SCHEMA_DOC_PATH.read_text(encoding="utf-8").strip()
    if raw.startswith("```json"):
        raw = raw[len("```json") :].strip()
    if raw.endswith("```"):
        raw = raw[:-3].strip()
    data = json.loads(raw)
    return {t["name"]: t for t in data["model"]["tables"]}


def load_stats() -> dict[str, dict]:
    rows = json.loads(STATS_PATH.read_text(encoding="utf-8"))
    out: dict[str, dict] = {}
    for r in rows:
        out[r["table_name"]] = {
            "liveRows": int(r["live_rows"]),
            "totalBytes": int(r["total_bytes"]),
            "tableBytes": int(r["table_bytes"]),
            "indexBytes": int(r["index_bytes"]),
            "prettySize": r["pretty_size"],
        }
    return out


def strip_backticks(s: str) -> str:
    return s.strip().strip("`")


def split_md_row(line: str) -> list[str]:
    # Split Markdown table row keeping trimmed cells
    s = line.strip()
    if s.startswith("|"):
        s = s[1:]
    if s.endswith("|"):
        s = s[:-1]
    return [c.strip() for c in s.split("|")]


def parse_blueprints(lines: list[str]) -> list[dict]:
    blueprints = []
    cur = None
    for line in lines:
        m = re.match(r"^###\s+(\d+)\.\s+(.+)$", line.strip())
        if m:
            if cur:
                blueprints.append(cur)
            cur = {"num": int(m.group(1)), "title": m.group(2).strip(), "steps": [], "rawText": ""}
            continue
        if cur and line.strip() and not line.strip().startswith("---"):
            cur["rawText"] += (line.strip() + "\n")
            # Extract ordered arrow flow `a -> b -> c`
            tables = re.findall(r"`([a-z0-9_]+)`", line)
            cur["tables"] = tables
            cur["rawText"] = cur["rawText"].strip()
    if cur:
        blueprints.append(cur)
    return blueprints


def parse_domain_overview(chunk: str) -> dict:
    lines = chunk.splitlines()
    title_bn = ""
    english_domain = ""
    model_file = ""
    declared_tables = 0
    declared_cols = 0

    for line in lines[:12]:
        if line.startswith("# "):
            title_bn = re.sub(r"^#\s+[০-৯0-9]+\.\s*", "", line).strip()
        elif line.startswith("**English Domain:**"):
            m = re.search(
                r"\*\*English Domain:\*\*\s*(.+?)\s*\|\s*\*\*Model File:\*\*\s*`([^`]+)`\s*\|\s*\*\*Tables:\*\*\s*(\d+)\s*\|\s*\*\*Total Columns:\*\*\s*(\d+)",
                line,
            )
            if m:
                english_domain = m.group(1).strip()
                model_file = m.group(2).strip()
                declared_tables = int(m.group(3))
                declared_cols = int(m.group(4))

    overview_start = chunk.find("## ডোমেন স্থাপত্য ও ব্যবসায়িক সারসংক্ষেপ")
    overview_end = chunk.find("## টেবিলভিত্তিক গভীর বিশ্লেষণ")
    ov_text = chunk[overview_start:overview_end] if overview_start != -1 and overview_end != -1 else ""

    ov_lines = ov_text.splitlines()
    intro_lines = []
    clusters = []
    workflows = []
    decisions = []
    seed_codes = []
    mermaid_lines = []
    important_notes = []

    section = "intro"
    in_mermaid = False

    for line in ov_lines[1:]:
        s = line.strip()
        if s.startswith("```mermaid"):
            in_mermaid = True
            continue
        if in_mermaid:
            if s.startswith("```"):
                in_mermaid = False
            else:
                mermaid_lines.append(line.rstrip())
            continue

        if s.startswith("### টেবিল ক্লাস্টার ম্যাপ"):
            section = "clusters"
            continue
        if s.startswith("### মূল ব্যবসায়িক ওয়ার্কফ্লো"):
            section = "workflows"
            continue
        if s.startswith("### ব্যবসায়িক সিদ্ধান্ত"):
            section = "decisions"
            continue
        if s.startswith("### স্ট্যান্ডার্ড সীড"):
            section = "seeds"
            continue
        if s.startswith("### ডোমেন ডেটা ও রিলেশনশিপ ডায়াগ্রাম"):
            section = "diagram"
            continue
        if s.startswith("> [!IMPORTANT]") or s.startswith("> [!NOTE]"):
            section = "note"
            continue

        if section == "intro":
            if s:
                intro_lines.append(s)
        elif section == "clusters" and s.startswith("- "):
            m = re.match(r"^-\s+\*\*(.+?):\*\*\s*(.+)$", s)
            if m:
                tbls = re.findall(r"`([a-z0-9_]+)`", m.group(2))
                clusters.append({"label": m.group(1).strip(), "tables": tbls, "raw": m.group(2).strip()})
            else:
                clusters.append({"label": "Cluster", "tables": re.findall(r"`([a-z0-9_]+)`", s), "raw": s[2:]})
        elif section == "workflows" and s.startswith("- "):
            m = re.match(r"^-\s+\*\*(.+?):\*\*\s*(.+)$", s)
            if m:
                workflows.append({"title": m.group(1).strip(), "detail": m.group(2).strip()})
            else:
                workflows.append({"title": "Workflow", "detail": s[2:]})
        elif section == "decisions" and s.startswith("- "):
            m = re.match(r"^-\s+\*\*(.+?)\*\*\s*(.+)$", s)
            if m:
                decisions.append({"title": m.group(1).strip().rstrip(":"), "detail": m.group(2).strip()})
            else:
                decisions.append({"title": "Decision", "detail": s[2:]})
        elif section == "seeds" and s:
            seed_codes.append(s)
        elif section == "note" and s.startswith(">"):
            important_notes.append(s.lstrip("> ").strip())

    return {
        "titleBn": title_bn,
        "englishDomain": english_domain,
        "modelFile": model_file,
        "declaredTables": declared_tables,
        "declaredColumns": declared_cols,
        "summary": " ".join(intro_lines).strip(),
        "clusters": clusters,
        "workflows": workflows,
        "decisions": decisions,
        "seedCodesRaw": " ".join(seed_codes).strip(),
        "mermaid": "\n".join(mermaid_lines).strip(),
        "importantNote": " ".join(important_notes).strip(),
    }


def parse_table_block(block: str) -> dict:
    lines = block.splitlines()
    head_m = re.match(r"^###\s+(\d+)\.\s+`([^`]+)`\s+\(মডেল ক্লাস:\s+`([^`]+)`\)", lines[0].strip())
    if not head_m:
        raise ValueError(f"Unexpected table heading: {lines[0]!r}")

    num = int(head_m.group(1))
    name = head_m.group(2).strip()
    model_class = head_m.group(3).strip()

    classification = ""
    pk_pattern = ""
    lifecycle = ""
    profile_text = ""
    purpose = ""
    why_needed = ""
    use_cases: list[str] = []
    arch_note = ""
    fields: list[dict] = []

    in_use_cases = False
    in_fields_table = False

    for line in lines[1:]:
        s = line.strip()
        if s.startswith("- **টেবিল শ্রেণীবিন্যাস (Classification):**"):
            in_use_cases = False
            rest = s.replace("- **টেবিল শ্রেণীবিন্যাস (Classification):**", "").strip()
            parts = [p.strip() for p in rest.split(" | ")]
            first = parts[0] if parts else rest
            if " — " in first:
                c_part, pk_part = first.split(" — ", 1)
                classification = c_part.strip()
                pk_pattern = pk_part.replace("**PK প্যাটার্ন:**", "").strip()
            else:
                classification = first
            for p in parts[1:]:
                if p.startswith("**ডাটা লাইফসাইকেল:**"):
                    lifecycle = p.replace("**ডাটা লাইফসাইকেল:**", "").strip()
                elif p.startswith("**স্কিমা ও রিলেশন প্রোফাইল :**") or p.startswith("**স্কিমা ও রিলেশন প্রোফাইল:**"):
                    profile_text = re.sub(r"^\*\*স্কিমা ও রিলেশন প্রোফাইল\s*:\*\*\s*", "", p).strip()
        elif s.startswith("- **ব্যবসায়িক ভূমিকা ও উদ্দেশ্য (Purpose):**"):
            in_use_cases = False
            purpose = s.replace("- **ব্যবসায়িক ভূমিকা ও উদ্দেশ্য (Purpose):**", "").strip()
        elif s.startswith("- **কেন এই টেবিলটি দরকার (Why This Table Is Needed & Problem Solved):**"):
            in_use_cases = False
            why_needed = s.replace("- **কেন এই টেবিলটি দরকার (Why This Table Is Needed & Problem Solved):**", "").strip()
        elif s.startswith("- **বাস্তব ব্যবহারের ক্ষেত্রসমূহ (Real-world Business Use Cases):**"):
            in_use_cases = True
        elif in_use_cases and re.match(r"^\d+\.\s+", s):
            use_cases.append(re.sub(r"^\d+\.\s+", "", s).strip())
        elif s.startswith("- **আর্কিটেকচারাল ও ভ্যালিডেশন নোট:**"):
            in_use_cases = False
            arch_note = s.replace("- **আর্কিটেকচারাল ও ভ্যালিডেশন নোট:**", "").strip()
        elif s.startswith("| Field (কলাম) |"):
            in_fields_table = True
        elif in_fields_table and s.startswith("| :---"):
            continue
        elif in_fields_table and s.startswith("|"):
            cells = split_md_row(line)
            if len(cells) >= 6:
                col_name = strip_backticks(cells[0])
                type_null = cells[1]
                pk_fk_cell = cells[2]
                why_col = cells[3]
                biz_col = cells[4]
                rules_col = cells[5]
                fields.append(
                    {
                        "name": col_name,
                        "mdTypeNull": type_null,
                        "mdPkFk": pk_fk_cell,
                        "whyExists": why_col,
                        "businessMeaning": biz_col,
                        "constraints": rules_col,
                    }
                )
        elif in_fields_table and not s:
            in_fields_table = False

    return {
        "num": num,
        "name": name,
        "modelClass": model_class,
        "classification": classification,
        "pkPattern": pk_pattern,
        "lifecycle": lifecycle,
        "profileText": profile_text,
        "purpose": purpose,
        "whyNeeded": why_needed,
        "useCases": use_cases,
        "archNote": arch_note,
        "fields": fields,
    }


def shorten_classification(text: str) -> str:
    if "Master / Core Configuration" in text:
        return "Master / Config"
    if "Seed / Lookup" in text:
        return "Seed / Lookup"
    if "Temporal / Association" in text:
        return "Temporal Bridge"
    if "Transactional" in text:
        return "Transactional"
    if "Audit" in text or "Log" in text or "History" in text:
        return "Audit / History"
    if "System" in text or "Engine" in text or "Framework" in text:
        return "System / Engine"
    return text.split("(")[0].strip()[:36]


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    DOMAINS_OUT.mkdir(parents=True, exist_ok=True)

    md_text = MD_PATH.read_text(encoding="utf-8")
    schema_tables = load_schema_dump()
    stats_map = load_stats()
    live_snapshots = json.loads(LIVE_SNAPSHOT_PATH.read_text(encoding="utf-8"))

    # Parse Blueprints section
    bp_start = md_text.find("## ০. এন্ড-টু-এন্ড এন্টারপ্রাইজ বিজনেস ফ্লো")
    first_anchor = md_text.find('<a id="party-py"></a>')
    blueprints = parse_blueprints(md_text[bp_start:first_anchor].splitlines())

    # Split domains by <a id="...-py"></a>
    domain_matches = list(re.finditer(r'<a id="([a-z0-9-]+)-py"></a>', md_text))
    assert len(domain_matches) == 17, f"Expected 17 domains, got {len(domain_matches)}"

    # First pass: collect domain blocks & table->domain mapping
    domain_chunks: list[tuple[str, str]] = []
    table_to_domain: dict[str, str] = {}
    parsed_domains_raw: list[tuple[str, dict, list[dict]]] = []

    for idx, m in enumerate(domain_matches):
        key = m.group(1)
        start = m.end()
        end = domain_matches[idx + 1].start() if idx + 1 < len(domain_matches) else len(md_text)
        chunk = md_text[start:end]
        domain_chunks.append((key, chunk))

        overview = parse_domain_overview(chunk)
        table_section = chunk[chunk.find("## টেবিলভিত্তিক গভীর বিশ্লেষণ") :]
        t_matches = list(re.finditer(r"(?=^### \d+\. `[^`]+`)", table_section, flags=re.M))
        tables = []
        for ti, tm in enumerate(t_matches):
            t_start = tm.start()
            t_end = t_matches[ti + 1].start() if ti + 1 < len(t_matches) else len(table_section)
            t_data = parse_table_block(table_section[t_start:t_end])
            table_to_domain[t_data["name"]] = key
            tables.append(t_data)

        parsed_domains_raw.append((key, overview, tables))

    total_parsed_tables = sum(len(t) for _, _, t in parsed_domains_raw)
    total_parsed_fields = sum(len(tbl["fields"]) for _, _, tlist in parsed_domains_raw for tbl in tlist)
    assert total_parsed_tables == 860, f"Expected 860 tables, got {total_parsed_tables}"
    assert total_parsed_fields == 9061, f"Expected 9061 fields, got {total_parsed_fields}"

    # Build incoming FK map across ALL 860 tables directly from PostgreSQL schema dump
    incoming_fks_map: dict[str, list[dict]] = {name: [] for name in schema_tables}
    for tname, tschema in schema_tables.items():
        for fk in tschema.get("foreignKeys", []):
            ref_tbl = fk["referencedTable"]
            if ref_tbl in incoming_fks_map:
                incoming_fks_map[ref_tbl].append(
                    {
                        "name": fk["name"],
                        "fromTable": tname,
                        "fromDomain": table_to_domain.get(tname, "common"),
                        "fromCols": fk["columns"],
                        "refCols": fk["referencedColumns"],
                    }
                )

    for k in incoming_fks_map:
        incoming_fks_map[k].sort(key=lambda x: (x["fromTable"], ",".join(x["fromCols"])))

    search_index = []
    domain_metas = []

    for d_index, (key, overview, tables) in enumerate(parsed_domains_raw, start=1):
        domain_live_rows = 0
        domain_populated = 0
        domain_bytes = 0
        domain_fks_out = 0
        domain_fks_in = 0
        domain_indexes = 0

        enriched_tables = []
        domain_table_summaries = []

        for tbl in tables:
            tname = tbl["name"]
            pg_t = schema_tables[tname]
            st = stats_map[tname]

            pg_cols_by_name = {c["name"]: c for c in pg_t["columns"]}
            pk_cols = pg_t.get("primaryKey", {}).get("columns", []) or [
                c["name"] for c in pg_t["columns"] if c.get("primaryKey")
            ]

            fks_out = [
                {
                    "name": fk["name"],
                    "cols": fk["columns"],
                    "refTable": fk["referencedTable"],
                    "refDomain": table_to_domain.get(fk["referencedTable"], "common"),
                    "refCols": fk["referencedColumns"],
                    "onDelete": fk.get("onDelete", "NO ACTION"),
                    "onUpdate": fk.get("onUpdate", "NO ACTION"),
                    "definition": fk["definition"],
                }
                for fk in pg_t.get("foreignKeys", [])
            ]
            fks_in = incoming_fks_map.get(tname, [])
            indexes = [
                {
                    "name": ix["name"],
                    "cols": ix["columns"],
                    "unique": ix["unique"],
                    "method": ix.get("method", "btree"),
                    "definition": ix["definition"],
                }
                for ix in pg_t.get("indexes", [])
            ]

            # Build per-column FK lookup from live PostgreSQL
            col_fks_pg: dict[str, list[dict]] = {}
            for fk in fks_out:
                for col, rcol in zip(fk["cols"], fk["refCols"]):
                    col_fks_pg.setdefault(col, []).append(
                        {"refTable": fk["refTable"], "refDomain": fk["refDomain"], "refCol": rcol}
                    )

            merged_fields = []
            # Ensure exact field count parity between MD and PG
            md_fields_by_name = {f["name"]: f for f in tbl["fields"]}
            assert len(tbl["fields"]) == len(pg_t["columns"]), (
                f"Column count mismatch on {tname}: md={len(tbl['fields'])} pg={len(pg_t['columns'])}"
            )

            for pg_c in pg_t["columns"]:
                cname = pg_c["name"]
                mdf = md_fields_by_name[cname]
                merged_fields.append(
                    {
                        "name": cname,
                        "pgType": pg_c["type"],
                        "nullable": pg_c["nullable"],
                        "pk": bool(pg_c["primaryKey"] or cname in pk_cols),
                        "defaultVal": pg_c["defaultValue"],
                        "fks": col_fks_pg.get(cname, []),
                        "whyExists": mdf["whyExists"],
                        "businessMeaning": mdf["businessMeaning"],
                        "constraints": mdf["constraints"],
                    }
                )

            domain_live_rows += st["liveRows"]
            if st["liveRows"] > 0:
                domain_populated += 1
            domain_bytes += st["totalBytes"]
            domain_fks_out += len(fks_out)
            domain_fks_in += len(fks_in)
            domain_indexes += len(indexes)

            short_cls = shorten_classification(tbl["classification"])

            enriched_table = {
                "num": tbl["num"],
                "name": tname,
                "modelClass": tbl["modelClass"],
                "domainKey": key,
                "domainTitle": overview["titleBn"],
                "classification": tbl["classification"],
                "classificationShort": short_cls,
                "pkPattern": tbl["pkPattern"],
                "lifecycle": tbl["lifecycle"],
                "purpose": tbl["purpose"],
                "whyNeeded": tbl["whyNeeded"],
                "useCases": tbl["useCases"],
                "archNote": tbl["archNote"],
                "live": {
                    "rows": st["liveRows"],
                    "totalBytes": st["totalBytes"],
                    "tableBytes": st["tableBytes"],
                    "indexBytes": st["indexBytes"],
                    "prettySize": st["prettySize"],
                    "pkName": pg_t.get("primaryKey", {}).get("name"),
                    "pkCols": pk_cols,
                    "columnCount": len(merged_fields),
                    "indexCount": len(indexes),
                    "fksOutCount": len(fks_out),
                    "fksInCount": len(fks_in),
                },
                "fksOut": fks_out,
                "fksIn": fks_in,
                "indexes": indexes,
                "fields": merged_fields,
            }
            enriched_tables.append(enriched_table)

            domain_table_summaries.append(
                {
                    "num": tbl["num"],
                    "name": tname,
                    "modelClass": tbl["modelClass"],
                    "classificationShort": short_cls,
                    "pkCols": pk_cols,
                    "columnCount": len(merged_fields),
                    "rows": st["liveRows"],
                    "totalBytes": st["totalBytes"],
                    "prettySize": st["prettySize"],
                    "fksOutCount": len(fks_out),
                    "fksInCount": len(fks_in),
                    "indexCount": len(indexes),
                    "purpose": tbl["purpose"],
                }
            )

            search_index.append(
                {
                    "num": tbl["num"],
                    "t": tname,
                    "m": tbl["modelClass"],
                    "d": key,
                    "dt": overview["titleBn"].split("(")[0].strip(),
                    "c": short_cls,
                    "r": st["liveRows"],
                    "b": st["totalBytes"],
                    "k": len(merged_fields),
                    "o": len(fks_out),
                    "i": len(fks_in),
                    "x": len(indexes),
                    "p": tbl["purpose"][:180],
                }
            )

        domain_payload = {
            "key": key,
            "index": d_index,
            "titleBn": overview["titleBn"],
            "englishDomain": overview["englishDomain"],
            "modelFile": overview["modelFile"],
            "summary": overview["summary"],
            "clusters": overview["clusters"],
            "workflows": overview["workflows"],
            "decisions": overview["decisions"],
            "seedCodesRaw": overview["seedCodesRaw"],
            "mermaid": overview["mermaid"],
            "importantNote": overview["importantNote"],
            "stats": {
                "tables": len(enriched_tables),
                "columns": sum(t["live"]["columnCount"] for t in enriched_tables),
                "populatedTables": domain_populated,
                "liveRows": domain_live_rows,
                "totalBytes": domain_bytes,
                "fksOut": domain_fks_out,
                "fksIn": domain_fks_in,
                "indexes": domain_indexes,
            },
            "tableSummaries": domain_table_summaries,
            "tables": enriched_tables,
        }

        (DOMAINS_OUT / f"{key}.json").write_text(
            json.dumps(domain_payload, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )

        top_tables = [
            {
                "name": t["name"],
                "rows": t["rows"],
                "fksInCount": t["fksInCount"],
                "columnCount": t["columnCount"],
            }
            for t in sorted(
                domain_table_summaries,
                key=lambda x: (x["fksInCount"], x["rows"], x["columnCount"]),
                reverse=True,
            )[:4]
        ]

        domain_metas.append(
            {
                "key": key,
                "index": d_index,
                "titleBn": overview["titleBn"],
                "englishDomain": overview["englishDomain"],
                "modelFile": overview["modelFile"],
                "summary": overview["summary"],
                "tableCount": len(enriched_tables),
                "columnCount": sum(t["live"]["columnCount"] for t in enriched_tables),
                "populatedTables": domain_populated,
                "liveRows": domain_live_rows,
                "totalBytes": domain_bytes,
                "fksOut": domain_fks_out,
                "fksIn": domain_fks_in,
                "indexes": domain_indexes,
                "clustersCount": len(overview["clusters"]),
                "topTables": top_tables,
            }
        )

    # Global live analytics computed directly from complete PG stats + FKs
    top_populated = [
        {
            "name": e["t"],
            "domainKey": e["d"],
            "modelClass": e["m"],
            "rows": e["r"],
            "bytes": e["b"],
            "columns": e["k"],
        }
        for e in sorted(search_index, key=lambda x: (x["r"], x["b"]), reverse=True)[:20]
    ]
    top_hubs = [
        {
            "name": e["t"],
            "domainKey": e["d"],
            "modelClass": e["m"],
            "incomingFks": e["i"],
            "outgoingFks": e["o"],
            "rows": e["r"],
            "columns": e["k"],
        }
        for e in sorted(search_index, key=lambda x: (x["i"], x["o"]), reverse=True)[:20]
    ]

    meta_payload = {
        "summary": live_snapshots["databaseSummary"],
        "blueprints": [
            {
                "num": bp["num"],
                "title": bp["title"],
                "description": bp["rawText"],
                "steps": [
                    {"table": t, "domainKey": table_to_domain.get(t, "common")}
                    for t in bp.get("tables", [])
                    if t in table_to_domain
                ],
            }
            for bp in blueprints
        ],
        "domains": domain_metas,
        "topPopulated": top_populated,
        "topHubs": top_hubs,
        "liveSnapshots": live_snapshots,
        "tableToDomain": table_to_domain,
        "searchIndex": search_index,
    }

    (OUT_DIR / "meta.json").write_text(
        json.dumps(meta_payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    print(
        json.dumps(
            {
                "domains": len(domain_metas),
                "tables": len(search_index),
                "columns": sum(d["columnCount"] for d in domain_metas),
                "populatedTables": sum(d["populatedTables"] for d in domain_metas),
                "liveRows": sum(d["liveRows"] for d in domain_metas),
                "fksOut": sum(d["fksOut"] for d in domain_metas),
                "indexes": sum(d["indexes"] for d in domain_metas),
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
