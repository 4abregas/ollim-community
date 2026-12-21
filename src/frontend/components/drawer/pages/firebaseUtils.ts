import { equalTo, get, onValue, orderByChild, query, ref, remove, set, update } from "firebase/database"

import { communityDb as db } from "../../../utils/communityFirebase"

// try to create a new node - can't overwrite existing ones
export async function createInteractionDb(dbid: string, secret: string, initialData: any): Promise<boolean> {
    if (!db) return false
    const interactionRef = ref(db, `interactions/${dbid}`)
    try {
        await set(interactionRef, { ...initialData, secret })
        return true
    } catch {
        return false
    }
}

// update existing node - can only update existing id if the secret matches
export async function updateInteractionDb(dbid: string, secret: string, updateData: any): Promise<boolean> {
    if (!db) return false
    const interactionRef = ref(db, `interactions/${dbid}`)
    try {
        await update(interactionRef, { ...updateData, secret })
        return true
    } catch {
        return false
    }
}

// delete existing node - can only delete if the secret matches
export async function deleteInteractionDb(dbid: string, secret: string): Promise<boolean> {
    if (!db) return false
    const interactionRef = ref(db, `interactions/${dbid}`)

    try {
        // only matching secret can write
        await update(interactionRef, { shouldDelete: true, secret })

        // anyone can delete if shouldDelete is true
        await remove(interactionRef)

        return true
    } catch {
        return false
    }
}

export async function getInteractionDb(dbid: string, secret: string): Promise<any> {
    if (!db) return null
    const interactionsRef = ref(db, "interactions")
    const secretQuery = query(interactionsRef, orderByChild("secret"), equalTo(secret))
    try {
        const snapshot = await get(secretQuery)
        if (snapshot.exists()) {
            let data = null
            snapshot.forEach((child) => {
                if (child.key === dbid) {
                    data = child.val()
                    return true // stop iteration
                }
                return false
            })
            return data
        }
    } catch (e) {
        console.error("Error fetching interaction:", e)
    }
    return null
}

export function subscribeInteraction(dbid: string, secret: string, callback: (data: any | null) => void): () => void {
    if (!db) { callback(null); return () => undefined }
    const interactionsRef = ref(db, "interactions")
    const secretQuery = query(interactionsRef, orderByChild("secret"), equalTo(secret))

    return onValue(secretQuery, (snapshot) => {
        if (snapshot.exists()) {
            let data = null
            snapshot.forEach((child) => {
                if (child.key === dbid) {
                    data = child.val()
                    return true // stop iteration
                }
                return false
            })
            callback(data)
        } else {
            callback(null)
        }
    })
}
