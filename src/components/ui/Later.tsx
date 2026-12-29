import { useDeferredValue, type ReactNode } from 'react'

/** Its content is drawn after the frame around it is on the screen, so the tap that opened it is answered at once. */
export function Later({ placeholder = null, children }: { placeholder?: ReactNode; children: ReactNode }) {
  return useDeferredValue(true, false) ? children : placeholder
}
