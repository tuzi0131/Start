import * as React from "react"
import { Dialog as DialogPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { HugeiconsIcon } from "@hugeicons/react"
import { Cancel01Icon } from "@/lib/hugeicons"

function Dialog({
  open,
  title,
  onClose,
  children,
  className,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: React.ReactNode
  className?: string
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => { if (!next) onClose() }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay data-slot="dialog-overlay" className="fixed inset-0 z-[80] bg-overlay" />
        <DialogPrimitive.Content
          data-slot="dialog-content"
          aria-describedby={undefined}
          className={cn(
            "fixed top-1/2 left-1/2 z-[80] grid w-[min(420px,calc(100vw-48px))] max-h-[min(640px,calc(100dvh-48px))] -translate-x-1/2 -translate-y-1/2 gap-4 overflow-auto rounded-2xl border border-border bg-popover p-5 text-popover-foreground shadow-lg",
            className
          )}
        >
          <DialogPrimitive.Title data-slot="dialog-title" className="pr-8 text-[17px] leading-snug font-semibold">
            {title}
          </DialogPrimitive.Title>
          {children}
          <DialogPrimitive.Close data-slot="dialog-close" asChild>
            <Button variant="ghost" size="icon-sm" className="absolute top-3.5 right-3.5" aria-label="关闭">
              <HugeiconsIcon icon={Cancel01Icon} strokeWidth={1.5} />
            </Button>
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

export { Dialog }
