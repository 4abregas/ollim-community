#!/usr/bin/env python3
"""한글 성경 텍스트 파일을 FreeShow가 읽는 Zefania XML로 바꾼다.

입력 줄 형식 (약어·전체 이름 모두 인식):
    창1:1 태초에 ...
    창세기 1:1 태초에 ...
    창 1장 1절 태초에 ...
참조가 없는 줄은 앞 절에 이어 붙인다. 줄 앞의 <소제목>은 지운다.

사용:
    python3 tools/bible_to_freeshow.py 입력.txt [입력2.txt ...] -o 개역개정.xml -n 개역개정
    python3 tools/bible_to_freeshow.py 성경폴더/ -o 개역개정.xml -n 개역개정
"""
import argparse
import re
import sys
from pathlib import Path
from xml.sax.saxutils import escape, quoteattr

BOOKS = [
    ("창세기", "창"), ("출애굽기", "출"), ("레위기", "레"), ("민수기", "민"), ("신명기", "신"),
    ("여호수아", "수"), ("사사기", "삿"), ("룻기", "룻"), ("사무엘상", "삼상"), ("사무엘하", "삼하"),
    ("열왕기상", "왕상"), ("열왕기하", "왕하"), ("역대상", "대상"), ("역대하", "대하"), ("에스라", "스"),
    ("느헤미야", "느"), ("에스더", "에"), ("욥기", "욥"), ("시편", "시"), ("잠언", "잠"),
    ("전도서", "전"), ("아가", "아"), ("이사야", "사"), ("예레미야", "렘"), ("예레미야애가", "애"),
    ("에스겔", "겔"), ("다니엘", "단"), ("호세아", "호"), ("요엘", "욜"), ("아모스", "암"),
    ("오바댜", "옵"), ("요나", "욘"), ("미가", "미"), ("나훔", "나"), ("하박국", "합"),
    ("스바냐", "습"), ("학개", "학"), ("스가랴", "슥"), ("말라기", "말"),
    ("마태복음", "마"), ("마가복음", "막"), ("누가복음", "눅"), ("요한복음", "요"), ("사도행전", "행"),
    ("로마서", "롬"), ("고린도전서", "고전"), ("고린도후서", "고후"), ("갈라디아서", "갈"), ("에베소서", "엡"),
    ("빌립보서", "빌"), ("골로새서", "골"), ("데살로니가전서", "살전"), ("데살로니가후서", "살후"),
    ("디모데전서", "딤전"), ("디모데후서", "딤후"), ("디도서", "딛"), ("빌레몬서", "몬"), ("히브리서", "히"),
    ("야고보서", "약"), ("베드로전서", "벧전"), ("베드로후서", "벧후"), ("요한일서", "요일"),
    ("요한이서", "요이"), ("요한삼서", "요삼"), ("유다서", "유"), ("요한계시록", "계"),
]
ALIASES = {"욥": 18, "룻": 8, "시": 19, "잠": 20, "요한1서": 62, "요한2서": 63, "요한3서": 64, "계시록": 66}

NAME_TO_NUM = {}
for i, (full, abbr) in enumerate(BOOKS, 1):
    NAME_TO_NUM[full] = i
    NAME_TO_NUM[abbr] = i
NAME_TO_NUM.update(ALIASES)

_names = sorted(NAME_TO_NUM, key=len, reverse=True)
REF = re.compile(
    r"^\s*(" + "|".join(map(re.escape, _names)) + r")\s*(\d+)\s*(?::|장|편)\s*(\d+)\s*절?\s*(.*)$"
)
TITLE = re.compile(r"^\s*<[^>]*>\s*")


def read_text(path: Path) -> str:
    raw = path.read_bytes()
    for enc in ("utf-8-sig", "cp949", "utf-16"):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            continue
    sys.exit(f"인코딩을 알 수 없는 파일: {path}")


def parse(paths):
    """{book: {chapter: {verse: text}}} 와 인식하지 못한 줄 목록을 돌려준다."""
    data, skipped, last = {}, [], None
    for path in paths:
        last = None  # do not let a heading at the top of this file attach to the previous file
        for lineno, line in enumerate(read_text(path).splitlines(), 1):
            line = line.strip()
            if not line:
                continue
            m = REF.match(line)
            if m:
                book, ch, vs = NAME_TO_NUM[m.group(1)], int(m.group(2)), int(m.group(3))
                text = TITLE.sub("", m.group(4)).strip()
                verses = data.setdefault(book, {}).setdefault(ch, {})
                verses[vs] = (verses[vs] + " " + text).strip() if vs in verses else text
                last = (book, ch, vs)
            elif last and (rest := TITLE.sub("", line).strip()):
                # continuation of the previous verse; a leading <소제목> is dropped, the text after it is kept
                b, c, v = last
                data[b][c][v] = (data[b][c][v] + " " + rest).strip()
            else:
                skipped.append(f"{path.name}:{lineno}: {line[:40]}")
    return data, skipped


def to_zefania(data, name):
    out = ['<?xml version="1.0" encoding="UTF-8"?>', f"<XMLBIBLE biblename={quoteattr(name)}>",
           f"<INFORMATION><title>{escape(name)}</title><language>KOR</language></INFORMATION>"]
    for book in sorted(data):
        full, abbr = BOOKS[book - 1]
        out.append(f'<BIBLEBOOK bnumber="{book}" bname={quoteattr(full)} babbr={quoteattr(abbr)}>')
        for ch in sorted(data[book]):
            out.append(f'<CHAPTER cnumber="{ch}">')
            for vs in sorted(data[book][ch]):
                text = data[book][ch][vs]
                if text:
                    out.append(f'<VERS vnumber="{vs}">{escape(text)}</VERS>')
            out.append("</CHAPTER>")
        out.append("</BIBLEBOOK>")
    out.append("</XMLBIBLE>")
    return "\n".join(out) + "\n"


def main():
    ap = argparse.ArgumentParser(description="한글 성경 텍스트 → FreeShow용 Zefania XML")
    ap.add_argument("inputs", nargs="+", help="텍스트 파일 또는 폴더")
    ap.add_argument("-o", "--output", required=True, help="만들 XML 파일")
    ap.add_argument("-n", "--name", default="성경", help="FreeShow에 표시할 번역본 이름")
    args = ap.parse_args()

    paths = []
    for item in args.inputs:
        p = Path(item)
        paths += sorted(p.glob("*.txt")) if p.is_dir() else [p]
    if not paths:
        sys.exit("입력 파일이 없습니다.")

    data, skipped = parse(paths)
    if not data:
        sys.exit("성경 구절을 한 줄도 인식하지 못했습니다. 줄 형식을 확인하세요 (예: 창1:1 본문).")

    Path(args.output).write_text(to_zefania(data, args.name), encoding="utf-8")
    verses = sum(len(v) for b in data.values() for v in b.values())
    print(f"완료: {args.output} — {len(data)}권, {verses}절")
    missing = [BOOKS[i - 1][0] for i in range(1, 67) if i not in data]
    if missing:
        print(f"빠진 책 {len(missing)}권: {', '.join(missing)}")
    if skipped:
        print(f"인식하지 못한 줄 {len(skipped)}개 (앞 10개):")
        for s in skipped[:10]:
            print("  " + s)


if __name__ == "__main__":
    main()
