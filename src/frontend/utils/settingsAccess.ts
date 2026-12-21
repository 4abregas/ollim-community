// Access to the Settings tabs of a profile. "devices" (장치) was added later: profiles saved before that have no value for it,
// so it follows the access of the 출력 tab ("display_settings") until it is set explicitly.

type SettingsAccess = { [tabId: string]: string | undefined } | undefined

export function getSettingsTabAccess(settings: SettingsAccess, tabId: string): string | undefined {
    if (tabId === "devices" && settings?.devices === undefined) return settings?.display_settings
    return settings?.[tabId]
}

export function isSettingsTabHidden(settings: SettingsAccess, tabId: string): boolean {
    return getSettingsTabAccess(settings, tabId) === "none"
}

/** every Settings tab is hidden: the Settings button is disabled */
export function isSettingsBlocked(settings: SettingsAccess, tabs: string[]): boolean {
    return tabs.every((tabId) => isSettingsTabHidden(settings, tabId))
}

/** the access object with the effective value of every tab (for showing it) */
export function withEffectiveSettingsAccess(settings: SettingsAccess, tabs: string[]): any {
    const result: any = { ...(settings as any) }
    tabs.forEach((tabId) => {
        const value = getSettingsTabAccess(settings, tabId)
        if (value !== undefined) result[tabId] = value
    })
    return result
}
