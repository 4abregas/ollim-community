/** All the forms a stream key can show up in inside ffmpeg output: raw and URL-encoded. */
function keyForms(key: string | undefined): string[] {
    if (!key) return []
    const forms = new Set([key, encodeURIComponent(key), encodeURI(key)])
    // longest first, so a longer form is never half-replaced by a shorter one
    return [...forms].filter(Boolean).sort((a, b) => b.length - a.length)
}

/** Replace the stream key (and therefore the full url + key) in ffmpeg output before it is logged or shown in the UI. */
export function redactStreamKey(text: string, key: string | undefined): string {
    if (!text) return text
    return keyForms(key).reduce((out, form) => out.split(form).join("***"), text)
}

/**
 * Line buffer for a child process stream: chunks can split a line (and the key inside it) anywhere,
 * so only complete lines are handed out. `flush` returns the unfinished remainder (call it when the stream ends).
 */
export function createLineBuffer() {
    let rest = ""
    return {
        push(chunk: string): string[] {
            rest += chunk
            const lines = rest.split(/\r\n|\n|\r/)
            rest = lines.pop() ?? ""
            return lines
        },
        flush(): string[] {
            const last = rest
            rest = ""
            return last ? [last] : []
        }
    }
}
