import type { ReactNode } from "react"
import { Collapsible as CollapsiblePrimitive } from "radix-ui"

import { cn } from "@/lib/utils"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowDown01Icon } from "@/lib/hugeicons"

function Disclosure({
  label,
  children,
  className,
  defaultOpen = false,
}: {
  label: ReactNode
  children: ReactNode
  className?: string
  defaultOpen?: boolean
}) {
  return (
    <CollapsiblePrimitive.Root data-slot="disclosure" defaultOpen={defaultOpen} className={cn("ui-disclosure", className)}>
      <CollapsiblePrimitive.Trigger data-slot="disclosure-trigger" className="ui-disclosure-trigger">
        <span>{label}</span>
        <HugeiconsIcon icon={ArrowDown01Icon} strokeWidth={1.5} className="ui-disclosure-chevron" aria-hidden="true" />
      </CollapsiblePrimitive.Trigger>
      <CollapsiblePrimitive.Content data-slot="disclosure-content" className="ui-disclosure-panel">
        <div className="ui-disclosure-body">{children}</div>
      </CollapsiblePrimitive.Content>
    </CollapsiblePrimitive.Root>
  )
}

export { Disclosure }
