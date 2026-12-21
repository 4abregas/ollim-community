#!/usr/bin/env python3
"""순서 텍스트 파일로 FreeShow 예배 순서 파일(.project)을 만든다.

사용:
    python3 tools/build_project.py
    python3 tools/build_project.py korean-pack/주일예배-순서.txt -o korean-pack/주일예배.project

순서 파일 형식:
    제목: 주일예배      ← 예배 이름
    묵도                ← 한 줄에 순서 하나
    사도신경            ← shows 폴더에 "사도신경.txt"가 있으면 그 자막을 넣는다
    # 로 시작하는 줄은 무시한다
"""
import argparse
import hashlib
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ITEM_STYLE = "top:88px;left:50px;height:904px;width:1820px;"  # FreeShow DEFAULT_ITEM_STYLE
LINE_STYLE = "font-size: 100px;"  # FreeShow getLine() 기본값


def make_id(*parts: str) -> str:
    """같은 입력이면 같은 id가 나오게 해서, 다시 가져와도 자막이 중복되지 않게 한다."""
    return hashlib.sha1("|".join(parts).encode("utf-8")).hexdigest()[:11]


def build_show(name: str, text: str, now: int) -> dict:
    layout_id = make_id("layout", name)
    slides, layout = {}, []
    blocks = [b for b in text.replace("\r", "").split("\n\n") if b.strip()]
    for i, block in enumerate(blocks):
        slide_id = make_id("slide", name, str(i))
        lines = [ln.strip() for ln in block.split("\n") if ln.strip()]
        slides[slide_id] = {
            "group": "",
            "color": None,
            "globalGroup": "verse",
            "settings": {},
            "notes": "",
            "items": [{
                "type": "text",
                "style": ITEM_STYLE,
                "lines": [{"align": "", "text": [{"value": ln, "style": LINE_STYLE}]} for ln in lines],
            }],
        }
        layout.append({"id": slide_id})
    return {
        "name": name,
        "private": False,
        "category": None,
        "settings": {"activeLayout": layout_id, "template": "default"},
        "timestamps": {"created": now, "modified": None, "used": None},
        "quickAccess": {},
        "meta": {},
        "slides": slides,
        "layouts": {layout_id: {"name": "기본", "notes": "", "slides": layout}},
        "media": {},
    }


def main():
    ap = argparse.ArgumentParser(description="순서 텍스트 → FreeShow 예배 순서 파일")
    ap.add_argument("order", nargs="?", default=str(ROOT / "korean-pack" / "주일예배-순서.txt"))
    ap.add_argument("-s", "--shows", default=str(ROOT / "korean-pack" / "shows"), help="자막 txt 폴더")
    ap.add_argument("-o", "--output", help="만들 파일 (기본: 순서 파일 옆 '<제목>.project')")
    args = ap.parse_args()

    order_path, shows_dir = Path(args.order), Path(args.shows)
    if not order_path.exists():
        sys.exit(f"순서 파일이 없습니다: {order_path}")

    title, entries = order_path.stem, []
    for raw in order_path.read_text(encoding="utf-8-sig").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("제목:"):
            title = line[3:].strip() or title
            continue
        entries.append(line)
    if not entries:
        sys.exit("순서가 한 줄도 없습니다.")

    now = int(time.time() * 1000)
    shows, items, with_show = {}, [], []
    for index, name in enumerate(entries):
        txt = shows_dir / f"{name}.txt"
        if txt.exists():
            show_id = make_id("show", name)
            shows[show_id] = build_show(name, txt.read_text(encoding="utf-8-sig"), now)
            items.append({"id": show_id, "type": "show"})
            with_show.append(name)
        else:
            items.append({"id": make_id("section", title, str(index), name)[:5], "type": "section", "name": name, "notes": ""})

    data = {
        "project": {"name": title, "created": now, "parent": "/", "shows": items},
        "parentFolder": "",
        "shows": shows,
    }
    out = Path(args.output) if args.output else order_path.with_name(f"{title}.project")
    text = json.dumps(data, ensure_ascii=False, indent=1)
    out.write_text(text, encoding="utf-8")
    # 프로그램 첫 실행 때 기본으로 들어가는 사본 (기본 순서 파일일 때만 갱신)
    bundled = ROOT / "src" / "frontend" / "values" / "koreanPack.json"
    if bundled.parent.exists() and order_path.resolve() == (ROOT / "korean-pack" / "주일예배-순서.txt").resolve():
        bundled.write_text(text + "\n", encoding="utf-8")
    print(f"완료: {out} — 순서 {len(items)}개, 자막 포함 {len(with_show)}개 ({', '.join(with_show) or '없음'})")


if __name__ == "__main__":
    main()
