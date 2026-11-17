import * as React from "react"

import { cn } from "@/lib/utils"

const fieldControl =
  "w-full min-w-0 rounded-lg border border-input bg-field text-sm text-foreground transition-[color,border-color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/25"

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(function Input({ className, type, ...props }, ref) {
  return (
    <input
      ref={ref}
      type={type}
      data-slot="input"
      className={cn(fieldControl, "h-10 px-3 [&::-webkit-search-cancel-button]:hidden", className)}
      {...props}
    />
  )
})

export { Input, fieldControl }
