// Builds website/guide/ from docs/guide/사용설명서.md (+ docs/guide/img).
// usage: node tools/website/build-guide.mjs
// A small converter that handles what the guide uses: headings, paragraphs, lists, tables, code blocks,
// block quotes, rules, images, links, bold, inline code. No dependencies.
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")
const srcMd = path.join(root, "docs/guide/사용설명서.md")
const srcImg = path.join(root, "docs/guide/img")
const outDir = path.join(root, "website/guide")

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

const slugCount = new Map()
function slugify(text) {
    let s = text.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").trim().replace(/\s+/g, "-")
    const n = slugCount.get(s) || 0
    slugCount.set(s, n + 1)
    return n ? `${s}-${n}` : s
}

// URLs allowed in links and images: http(s), same-page "#..." and relative paths. Anything else (javascript:, data:, //host) is dropped.
function safeUrl(u) {
    if (/^https?:\/\//i.test(u) || u.startsWith("#")) return true
    if (u.startsWith("//") || u.startsWith("\\")) return false
    return !/^[A-Za-z][A-Za-z0-9+.-]*:/.test(u)
}

// Guide images get a size class from their intrinsic width: full window shots, dialogs, small panels.
function imgClass(width) {
    return width >= 1200 ? "img-full" : width >= 500 ? "img-dialog" : "img-panel"
}
// width / height from the PNG header of a guide image ("img/x.png" relative to docs/guide); null if not a local PNG
function pngSize(src) {
    if (/^[A-Za-z][A-Za-z0-9+.-]*:|^\/|^\\/.test(src)) return null
    const file = path.resolve(path.dirname(srcMd), src)
    if (!file.startsWith(srcImg + path.sep) || !fs.existsSync(file)) return null
    const b = fs.readFileSync(file)
    if (b.length < 24 || b.toString("latin1", 1, 4) !== "PNG") return null
    return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }
}

// emphasis on plain text only: the text is escaped here, so markers never touch attribute values
function emphasis(text) {
    return text
        .split(/(\*\*[^*]+\*\*)/)
        .map((p) => {
            if (/^\*\*[^*]+\*\*$/.test(p)) return `<strong>${esc(p.slice(2, -2))}</strong>`
            return p
                .split(/(?<![*\w])(\*[^*\s][^*]*\*)(?!\*)/)
                .map((q) => (/^\*[^*\s][^*]*\*$/.test(q) ? `<em>${esc(q.slice(1, -1))}</em>` : esc(q)))
                .join("")
        })
        .join("")
}

// tokens first (code span, image, link), emphasis only on the text between them
const TOKEN = /`([^`]+)`|!\[([^\]]*)\]\(([^)\s]+)\)|\[((?:[^\]`]|`[^`]*`)+)\]\(([^)\s]+)\)/g
function inline(text, inLink = false) {
    let out = ""
    let last = 0
    for (const m of text.matchAll(TOKEN)) {
        out += emphasis(text.slice(last, m.index))
        last = m.index + m[0].length
        if (m[1] !== undefined) out += `<code>${esc(m[1])}</code>`
        else if (m[3] !== undefined) {
            if (safeUrl(m[3]) && !inLink) {
                const size = pngSize(m[3])
                const dims = size ? ` width="${size.w}" height="${size.h}" class="${imgClass(size.w)}"` : ""
                out += `<img src="${esc(m[3])}" alt="${esc(m[2])}"${dims} loading="lazy">`
            }
            else out += esc(m[2])
        } else {
            const label = inline(m[4], true)
            if (safeUrl(m[5]) && !inLink) {
                const ext = /^https?:/i.test(m[5]) ? ' rel="noopener"' : ""
                out += `<a href="${esc(m[5])}"${ext}>${label}</a>`
            } else out += label
        }
    }
    return out + emphasis(text.slice(last))
}

// heading text without markdown (ids, table of contents)
function plain(text) {
    return text
        .replace(/!\[([^\]]*)\]\([^)\s]+\)/g, "$1")
        .replace(/\[((?:[^\]`]|`[^`]*`)+)\]\([^)\s]+\)/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/(?<![*\w])\*([^*\s][^*]*)\*(?!\*)/g, "$1")
}

function selfTest() {
    const eq = (got, want) => {
        if (got !== want) throw new Error(`self-check failed:\n got:  ${got}\n want: ${want}`)
    }
    eq(inline("a **b** c"), "a <strong>b</strong> c")
    eq(inline("x `**y**` z"), "x <code>**y**</code> z")
    eq(inline("[hi](https://a.b/c?d=**e**)"), '<a href="https://a.b/c?d=**e**" rel="noopener">hi</a>')
    eq(inline("[a](javascript:alert(1))"), "a)")
    eq(inline("[a](JaVaScRiPt:x)"), "a")
    eq(inline("![p](data:image/png;base64,xx)"), "p")
    eq(inline("![p](//evil.example/x.png)"), "p")
    eq(inline("![a **b** c](img/x_y_.png)"), '<img src="img/x_y_.png" alt="a **b** c" loading="lazy">')
    eq(inline("[`code` 보기](#sec)"), '<a href="#sec"><code>code</code> 보기</a>')
    eq(inline('[x](a"b.html)'), '<a href="a&quot;b.html">x</a>')
    eq(inline("a *i* b"), "a <em>i</em> b")
    eq(inline("1 * 2 * 3"), "1 * 2 * 3")
    eq(imgClass(1700), "img-full")
    eq(imgClass(1200), "img-full")
    eq(imgClass(1199), "img-dialog")
    eq(imgClass(500), "img-dialog")
    eq(imgClass(499), "img-panel")
    eq(imgClass(374), "img-panel")
    eq(plain("**굵게** `코드` [링크](a.html) ![그림](x.png)"), "굵게 코드 링크 그림")
}
selfTest()

const lines = fs.readFileSync(srcMd, "utf8").replace(/\r\n/g, "\n").split("\n")
const out = []
const toc = [] // h2 entries
let title = "Ollim 사용 설명서"
let i = 0
const isBlank = (l) => l.trim() === ""
const listRe = /^(\s*)(-|\*|\d+\.)\s+(.*)$/

while (i < lines.length) {
    const line = lines[i]
    if (isBlank(line)) { i++; continue }

    // fenced code
    if (line.startsWith("```")) {
        const buf = []
        i++
        while (i < lines.length && !lines[i].startsWith("```")) buf.push(lines[i++])
        i++
        out.push(`<pre><code>${esc(buf.join("\n"))}</code></pre>`)
        continue
    }
    // heading
    const hm = /^(#{1,4})\s+(.*)$/.exec(line)
    if (hm) {
        const level = hm[1].length
        const text = hm[2].trim()
        const ptext = plain(text)
        const id = slugify(ptext)
        if (level === 1) title = ptext
        if (level === 2) toc.push({ id, text: ptext })
        out.push(`<h${level} id="${id}">${inline(text)}</h${level}>`)
        i++
        continue
    }
    if (/^---+\s*$/.test(line)) { out.push("<hr>"); i++; continue }
    // block quote
    if (line.startsWith(">")) {
        const buf = []
        while (i < lines.length && lines[i].startsWith(">")) buf.push(lines[i++].replace(/^>\s?/, ""))
        out.push(`<blockquote><p>${inline(buf.join(" "))}</p></blockquote>`)
        continue
    }
    // table
    if (line.startsWith("|") && i + 1 < lines.length && /^\|[\s|:-]+\|?\s*$/.test(lines[i + 1])) {
        const cells = (l) => l.replace(/^\|/, "").replace(/\|\s*$/, "").split("|").map((c) => c.trim())
        const head = cells(line)
        i += 2
        const rows = []
        while (i < lines.length && lines[i].startsWith("|")) rows.push(cells(lines[i++]))
        out.push(
            `<div class="tbl"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${rows
                .map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`)
                .join("")}</tbody></table></div>`
        )
        continue
    }
    // list (ul / ol); items may be separated by blank lines and have indented continuation lines
    const lm = listRe.exec(line)
    if (lm) {
        const ordered = /\d/.test(lm[2])
        const start = ordered ? parseInt(lm[2], 10) : 1
        const items = []
        while (i < lines.length) {
            const m = listRe.exec(lines[i])
            if (m && /\d/.test(m[2]) === ordered && m[1].length === lm[1].length) {
                items.push([m[3]])
                i++
                continue
            }
            if (!isBlank(lines[i]) && /^\s+\S/.test(lines[i]) && items.length) { items[items.length - 1].push(lines[i].trim()); i++; continue }
            if (isBlank(lines[i])) {
                // a blank line continues the list only if the next non-blank line is an item of the same kind
                let j = i
                while (j < lines.length && isBlank(lines[j])) j++
                const nm = j < lines.length ? listRe.exec(lines[j]) : null
                if (nm && /\d/.test(nm[2]) === ordered && nm[1].length === lm[1].length) { i = j; continue }
            }
            break
        }
        const tag = ordered ? "ol" : "ul"
        const startAttr = ordered && start !== 1 ? ` start="${start}"` : ""
        out.push(`<${tag}${startAttr}>${items.map((it) => `<li>${inline(it.join(" "))}</li>`).join("")}</${tag}>`)
        continue
    }
    // paragraph
    const buf = []
    while (i < lines.length && !isBlank(lines[i]) && !/^(#{1,4}\s|```|>|---+\s*$)/.test(lines[i]) && !listRe.test(lines[i])) {
        buf.push(lines[i++].trim())
    }
    out.push(`<p>${inline(buf.join(" "))}</p>`)
}

const nav = (cur) => `<nav>
  <div class="wrap">
    <a class="logo" href="../index.html" aria-label="Ollim">ollim<span aria-hidden="true">.</span></a>
    <div class="links" id="site-links">
      <a href="../index.html#features">기능</a>
      <a href="../index.html#easy">쉬운 화면</a>
      <a href="index.html"${cur ? ' aria-current="page"' : ""}>사용 설명서</a>
      <a href="../index.html#faq">자주 묻는 질문</a>
    </div>
    <a class="btn solid" href="../index.html#top">내려받기</a>
    <button class="menu-btn" type="button" aria-expanded="false" aria-controls="site-links">메뉴</button>
  </div>
</nav>`

const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="찬양 가사와 성경·설교 자막을 띄우고, 영상과 PPT·PDF를 보여 주고, 예배 화면을 유튜브로 송출할 수 있습니다.">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(title)}">
<meta property="og:locale" content="ko_KR">
<meta name="theme-color" content="#161617">
<link rel="icon" type="image/png" href="../img/icon.png">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable.min.css">
<link rel="stylesheet" href="../style.css">
</head>
<body>
<a class="skip" href="#main-content">본문으로 건너뛰기</a>
${nav(true)}
<div class="doc">
  <aside class="toc" aria-label="차례">
    <b>차례</b>
${toc.filter((t) => t.text !== "차례").map((t) => `    <a href="#${t.id}">${esc(t.text)}</a>`).join("\n")}
  </aside>
  <main class="prose" id="main-content">
${out.join("\n")}
  </main>
</div>
<script src="../site.js"></script>
</body>
</html>
`

// every local guide image must carry its size and class (no layout shift, consistent rendering)
const badImgs = [...html.matchAll(/<img [^>]*>/g)].map((m) => m[0]).filter((t) => /src="img\//.test(t) && !/ width="\d+" height="\d+" class="img-(full|dialog|panel)"/.test(t))
if (badImgs.length) throw new Error(`self-check failed: guide images without size/class:\n${badImgs.join("\n")}`)
fs.mkdirSync(outDir, { recursive: true })
fs.writeFileSync(path.join(outDir, "index.html"), html)
fs.rmSync(path.join(outDir, "img"), { recursive: true, force: true })
fs.cpSync(srcImg, path.join(outDir, "img"), { recursive: true })
// the guide links to ../tools/bible_to_freeshow.py (optional Bible converter), so the page carries it along
const toolsOut = path.join(root, "website/tools")
fs.mkdirSync(toolsOut, { recursive: true })
fs.copyFileSync(path.join(root, "tools/bible_to_freeshow.py"), path.join(toolsOut, "bible_to_freeshow.py"))
console.log(`wrote ${path.relative(root, path.join(outDir, "index.html"))} (${toc.length} sections)`)
