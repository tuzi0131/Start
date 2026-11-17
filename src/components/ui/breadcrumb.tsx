import * as React from "react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

export type BreadcrumbItem = {
  label: string
  /** Omit for the current page: it renders as text, not a link. */
  onClick?: () => void
  title?: string
}

/** Header trail. Items with `onClick` are buttons; the last item is the
 * current page and stays plain text, matching the aria-current semantics. */
function Breadcrumb({ items, className }: { items: BreadcrumbItem[]; className?: string }) {
  return (
    <nav aria-label="面包屑" className={cn("ui-breadcrumb flex min-w-0 items-center gap-1.5 text-xs", className)}>
      <ol className="ui-breadcrumb-list flex min-w-0 items-center gap-1.5">
        {items.map((item, index) => {
          const last = index === items.length - 1
          return (
            <li key={item.label + index} className="ui-breadcrumb-item flex min-w-0 items-center gap-1.5">
              {index > 0 && <span aria-hidden="true" className="ui-breadcrumb-sep">/</span>}
              {item.onClick && !last ? (
                <Button variant="link" size="xs" className="ui-breadcrumb-link px-0 text-xs" onClick={item.onClick}>
                  {item.label}
                </Button>
              ) : (
                <span
                  className="ui-breadcrumb-current truncate"
                  aria-current={last ? "page" : undefined}
                  title={item.title || item.label}
                >
                  {item.label}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

export { Breadcrumb }
