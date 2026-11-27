import { Html } from '@react-three/drei'
import type { ComponentProps } from 'react'
import { SessionContext, useSession } from '../game/hooks'

/**
 * drei's <Html> renders its children into a separate React root, which loses our context.
 * This wrapper re-provides the session so hooks work inside in-world panels.
 */
export function WorldHtml({ children, ...props }: ComponentProps<typeof Html>) {
  const session = useSession()
  return (
    <Html {...props}>
      <SessionContext.Provider value={session}>{children}</SessionContext.Provider>
    </Html>
  )
}
