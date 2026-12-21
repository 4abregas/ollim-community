// Renders the Ollim app icon (the "ollim." wordmark on a dark rounded tile) and writes every icon file the app uses.
// usage: node_modules/electron/dist/Electron.app/Contents/MacOS/Electron tools/brand/make-icon.js   (macOS: needs sips + iconutil)
const { app, BrowserWindow } = require("electron")
const fs = require("fs")
const path = require("path")
const { execFileSync } = require("child_process")

const ROOT = path.resolve(__dirname, "../..")
const font = fs.readFileSync(path.join(ROOT, "public/fonts/CMGSans-Bold.woff2")).toString("base64")
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:W;src:url(data:font/woff2;base64,${font});font-weight:700}
html,body{margin:0;width:1024px;height:1024px;background:transparent;overflow:hidden}
.tile{position:absolute;left:100px;top:100px;width:824px;height:824px;border-radius:186px;background:#2a2a2c;box-sizing:border-box;border:6px solid #3a3a3d;display:flex;align-items:center;justify-content:center}
.w{font-family:W;font-weight:700;font-size:252px;letter-spacing:-0.04em;color:#ececee;line-height:1;-webkit-text-stroke:5px #ececee;padding-bottom:24px}
.w span{color:#e0892b;-webkit-text-stroke:5px #e0892b}
</style><div class="tile"><div class="w">ollim<span>.</span></div></div>`

function ico(pngs) {
    // ICO container with PNG-compressed images
    const head = Buffer.alloc(6 + 16 * pngs.length)
    head.writeUInt16LE(1, 2)
    head.writeUInt16LE(pngs.length, 4)
    let offset = head.length
    pngs.forEach(({ size, data }, i) => {
        const o = 6 + 16 * i
        head.writeUInt8(size >= 256 ? 0 : size, o)
        head.writeUInt8(size >= 256 ? 0 : size, o + 1)
        head.writeUInt16LE(1, o + 4)
        head.writeUInt16LE(32, o + 6)
        head.writeUInt32LE(data.length, o + 8)
        head.writeUInt32LE(offset, o + 12)
        offset += data.length
    })
    return Buffer.concat([head, ...pngs.map((p) => p.data)])
}

app.disableHardwareAcceleration()
app.whenReady().then(async () => {
    const win = new BrowserWindow({ show: false, width: 1024, height: 1024, useContentSize: true, transparent: true, frame: false, webPreferences: { offscreen: true } })
    await win.loadURL("data:text/html;base64," + Buffer.from(html).toString("base64"))
    await win.webContents.executeJavaScript("document.fonts.ready.then(() => new Promise(r => setTimeout(r, 300)))")
    const image = await win.webContents.capturePage()
    const png = (size) => image.resize({ width: size, height: size, quality: "best" }).toPNG()

    const tmp = fs.mkdtempSync(path.join(require("os").tmpdir(), "ollim-icon-"))
    const master = path.join(tmp, "icon-1024.png")
    fs.writeFileSync(master, png(1024))
    const out = (rel, data) => { fs.writeFileSync(path.join(ROOT, rel), data); console.log("wrote", rel) }

    out("public/icon.png", png(1024))
    out("public/512x512.png", png(512))
    out("scripts/snap/gui/icon.png", png(512))
    out("website/img/icon.png", png(512))
    out("src/server/icon.png", png(256))
    out("public/icon.ico", ico([16, 24, 32, 48, 64, 128, 256].map((size) => ({ size, data: png(size) }))))

    const set = path.join(tmp, "icon.iconset")
    fs.mkdirSync(set)
    for (const s of [16, 32, 128, 256, 512]) {
        fs.writeFileSync(path.join(set, `icon_${s}x${s}.png`), png(s))
        fs.writeFileSync(path.join(set, `icon_${s}x${s}@2x.png`), png(s * 2))
    }
    execFileSync("iconutil", ["-c", "icns", set, "-o", path.join(ROOT, "public/icon.icns")])
    console.log("wrote public/icon.icns")
    fs.rmSync(tmp, { recursive: true, force: true })
    app.quit()
})
