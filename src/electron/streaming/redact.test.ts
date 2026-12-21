import { describe, expect, it } from "vitest"
import { createLineBuffer, redactStreamKey } from "./redact"

describe("redactStreamKey", () => {
    it("removes the key from the full destination url", () => {
        const out = redactStreamKey("Error opening output rtmp://example.test/live2/abcd-1234: Connection refused", "abcd-1234")
        expect(out).toBe("Error opening output rtmp://example.test/live2/***: Connection refused")
    })

    it("removes every occurrence", () => {
        expect(redactStreamKey("k1 and k1", "k1")).toBe("*** and ***")
    })

    it("removes a URL-encoded key", () => {
        const out = redactStreamKey("failed rtmp://x.test/live/ab%2Bcd and ab+cd", "ab+cd")
        expect(out).not.toContain("ab%2Bcd")
        expect(out).not.toContain("ab+cd")
    })

    it("handles keys with regex metacharacters", () => {
        const out = redactStreamKey("url rtmp://x.test/a/(k.*)[1]?$ end", "(k.*)[1]?$")
        expect(out).toBe("url rtmp://x.test/a/*** end")
    })

    it("leaves text alone without a key", () => {
        expect(redactStreamKey("hello", "")).toBe("hello")
        expect(redactStreamKey("hello", undefined)).toBe("hello")
    })
})

describe("createLineBuffer", () => {
    it("joins a line (and the key in it) split across chunks", () => {
        const buffer = createLineBuffer()
        const lines = [...buffer.push("Error opening rtmp://x.test/live/abcd"), ...buffer.push("-1234: refused\nnext")]
        expect(lines).toEqual(["Error opening rtmp://x.test/live/abcd-1234: refused"])
        expect(redactStreamKey(lines[0], "abcd-1234")).not.toContain("abcd-1234")
        expect(buffer.flush()).toEqual(["next"])
        expect(buffer.flush()).toEqual([])
    })
})
