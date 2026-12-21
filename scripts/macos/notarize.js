// Notarizes the signed Mac app after electron-builder signed it (afterSign hook). No-op when nothing to do:
// - not a Mac build, or the app is not signed with a "Developer ID Application" identity (unsigned test builds), or
// A Developer ID signed app with missing or incomplete credentials FAILS the build (unless OLLIM_SKIP_NOTARIZE=1, only when nothing is
// half-filled), so a signed but un-notarized build is never made by accident.
// Credentials (first match wins), none of them is stored in the repo:
//   1. APPLE_KEYCHAIN_PROFILE                       profile made once with `xcrun notarytool store-credentials` (preferred, no password in env)
//   2. APPLE_API_KEY (path to .p8) + APPLE_API_KEY_ID + APPLE_API_ISSUER
//   3. APPLE_ID + APPLE_APP_SPECIFIC_PASSWORD + APPLE_TEAM_ID
// The notarization ticket is stapled to the .app (done by @electron/notarize), so the app passes Gatekeeper offline.

const { spawnSync } = require("child_process")
const { notarize } = require("@electron/notarize")

function isDeveloperIdSigned(appPath) {
    const res = spawnSync("codesign", ["-dv", "--verbose=2", appPath], { encoding: "utf-8" })
    const out = `${res.stdout || ""}\n${res.stderr || ""}`
    return res.status === 0 && /^Authority=Developer ID Application:/m.test(out) && !/Signature=adhoc/i.test(out)
}

// Returns { credentials } or { missing: [...] } (a started but incomplete set) or {} (nothing set at all).
function getCredentials(env) {
    if (env.APPLE_KEYCHAIN_PROFILE) return { credentials: { keychainProfile: env.APPLE_KEYCHAIN_PROFILE } }
    const sets = [
        { names: ["APPLE_API_KEY", "APPLE_API_KEY_ID", "APPLE_API_ISSUER"], build: (e) => ({ appleApiKey: e.APPLE_API_KEY, appleApiKeyId: e.APPLE_API_KEY_ID, appleApiIssuer: e.APPLE_API_ISSUER }) },
        { names: ["APPLE_ID", "APPLE_APP_SPECIFIC_PASSWORD", "APPLE_TEAM_ID"], build: (e) => ({ appleId: e.APPLE_ID, appleIdPassword: e.APPLE_APP_SPECIFIC_PASSWORD, teamId: e.APPLE_TEAM_ID }) }
    ]
    let partial = null
    for (const set of sets) {
        const missing = set.names.filter((n) => !env[n])
        if (!missing.length) return { credentials: set.build(env) }
        if (missing.length < set.names.length && !partial) partial = missing
    }
    return partial ? { missing: partial } : {}
}

exports.getCredentials = getCredentials

exports.default = async function notarizing(context) {
    const { electronPlatformName, appOutDir } = context
    if (electronPlatformName !== "darwin") return

    const appPath = `${appOutDir}/${context.packager.appInfo.productFilename}.app`

    if (!isDeveloperIdSigned(appPath)) {
        console.log("notarize: skipped, the app is not signed with a Developer ID Application identity (test build)")
        return
    }
    const skip = process.env.OLLIM_SKIP_NOTARIZE === "1"
    const { credentials, missing } = getCredentials(process.env)
    if (!credentials) {
        // a signed build that is not notarized is blocked by Gatekeeper on other Macs: never produce one by accident
        const why = missing ? `incomplete credentials, missing: ${missing.join(", ")}` : "no credentials set (APPLE_KEYCHAIN_PROFILE, APPLE_API_KEY*, or APPLE_ID*)"
        if (skip && !missing) {
            console.log("notarize: skipped on request (OLLIM_SKIP_NOTARIZE=1). This build is signed but NOT notarized.")
            return
        }
        throw new Error(`notarize: the app is Developer ID signed but ${why}. Set the credentials, or OLLIM_SKIP_NOTARIZE=1 for a signed-only test build.`)
    }

    console.log("notarize: submitting", appPath, "(this can take several minutes)")
    await notarize({ tool: "notarytool", appPath, ...credentials })
    console.log("notarize: done")
}
