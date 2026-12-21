/** Index of the slide after `current` (skipping disabled slides). Loops to the first slide after the last. Null when there is nothing to show. */
export function nextAnnouncementIndex(slides: { data?: { disabled?: boolean } }[], current: number): number | null {
    const count = slides.length
    if (!count) return null

    for (let step = 1; step <= count; step++) {
        const index = (current + step) % count
        if (!slides[index]?.data?.disabled) return index
    }
    return null
}
