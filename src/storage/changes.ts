type Listener = (store: string, id: string, removed: boolean) => void

let listener: Listener | undefined

/** The signed-in copy listens here to know what to send. Nobody listens in the public copy. */
export const onRecordChange = (next: Listener | undefined) => { listener = next }

export const reportChange: Listener = (store, id, removed) => listener?.(store, id, removed)
