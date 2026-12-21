// usage: [VIEWPORT=1700x1000] node cdp.mjs '<js expression>' [screenshot.png]
const [expr, shot] = process.argv.slice(2)
setTimeout(() => { console.error("cdp.mjs timeout"); process.exit(2) }, 45000)
const targets = await (await fetch("http://127.0.0.1:9333/json/list")).json()
const wantOutput = process.env.TARGET === "output"
let ws, send
for (const t of targets.filter((x) => x.url.startsWith("http://localhost:3000") && x.type === "page")) {
    const w = new WebSocket(t.webSocketDebuggerUrl)
    await new Promise((r) => (w.onopen = r))
    let id = 0
    const pending = new Map()
    w.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id) } }
    const s = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); w.send(JSON.stringify({ id: i, method, params })) })
    const isOut = (await s("Runtime.evaluate", { expression: `!!document.querySelector("[class*='output_window']")`, returnByValue: true })).result?.result?.value
    if (!!isOut === wantOutput) { ws = w; send = s; break }
    w.close()
}
if (!ws) { console.error("no matching app page target"); process.exit(1) }
// optional: VIEWPORT=1700x1000 emulates that window size (the real window is limited by the screen size)
if (process.env.VIEWPORT) {
    const [width, height] = process.env.VIEWPORT.split("x").map(Number)
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false })
    await new Promise((r) => setTimeout(r, 600))
}
if (expr) {
    const res = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true })
    if (res.result?.exceptionDetails) console.log("EXCEPTION", JSON.stringify(res.result.exceptionDetails.exception?.description || res.result.exceptionDetails))
    else console.log(typeof res.result?.result?.value === "string" ? res.result.result.value : JSON.stringify(res.result?.result?.value, null, 1))
}
if (shot) {
    const r = await send("Page.captureScreenshot", { format: "png" })
    const fs = await import("node:fs")
    fs.writeFileSync(shot, Buffer.from(r.result.data, "base64"))
    console.log("saved", shot)
}
ws.close(); process.exit(0)
