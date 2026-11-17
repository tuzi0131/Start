import * as React from "react"

import { cn } from "@/lib/utils"
import { fieldControl } from "@/components/ui/input"

const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      data-slot="textarea"
      className={cn(fieldControl, "flex min-h-19 resize-y px-3 py-2.5 leading-normal", className)}
      {...props}
    />
  )
})

export { Textarea }
