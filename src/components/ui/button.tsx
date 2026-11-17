import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"
import { Spinner } from "@/components/ui/spinner"

const interaction = "cursor-pointer outline-none disabled:pointer-events-none disabled:opacity-50"

const buttonVariants = cva(
  interaction + " inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-[color,background-color,box-shadow,opacity,transform] select-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[.98] aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-[inset_0_1px_0_#ffffff24] hover:opacity-90",
        secondary: "bg-secondary text-secondary-foreground shadow-sm hover:bg-muted",
        outline: "border border-input bg-transparent text-foreground hover:bg-accent",
        ghost: "text-foreground hover:bg-accent",
        destructive: "bg-destructive text-white hover:opacity-90 focus-visible:ring-destructive/40",
        link: "rounded-sm text-primary underline-offset-4 hover:underline",
      },
      size: {
        xs: "h-6 gap-1 px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1.5 px-3 text-[13px]",
        default: "h-8 px-4 text-sm",
        lg: "h-10 px-5 text-sm",
        icon: "size-8",
        "icon-sm": "size-7",
      },
      block: { true: "w-full" },
    },
    defaultVariants: { variant: "secondary", size: "default" },
  }
)

type Variant = NonNullable<VariantProps<typeof buttonVariants>["variant"]> | "bare"
type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  Omit<VariantProps<typeof buttonVariants>, "variant"> & { variant?: Variant; asChild?: boolean; loading?: boolean }

/** The only workbench button. `variant="bare"` keeps focus, disabled and type
 * handling but leaves the look to page CSS (list rows, cards, rail items). */
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "secondary", size = "default", block, asChild = false, loading = false, disabled, type, children, ...props },
  ref
) {
  const Comp = asChild ? Slot.Root : "button"
  const bare = variant === "bare"
  return (
    <Comp
      ref={ref}
      type={asChild ? undefined : type || "button"}
      data-slot={bare ? "bare-button" : "button"}
      data-variant={bare ? undefined : variant}
      data-size={bare ? undefined : size}
      disabled={asChild ? undefined : disabled || loading}
      aria-busy={loading || undefined}
      className={bare
        ? cn(interaction, "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", block && "w-full", className)
        : cn(buttonVariants({ variant, size, block, className }))}
      {...props}
    >
      {asChild ? children : <>{loading && <Spinner aria-hidden="true" />}{children}</>}
    </Comp>
  )
})

export { Button, buttonVariants, type ButtonProps }
