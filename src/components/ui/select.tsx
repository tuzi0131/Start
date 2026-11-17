import { Select as SelectPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"
import { HugeiconsIcon } from "@hugeicons/react"
import { Tick02Icon, UnfoldMoreIcon } from "@/lib/hugeicons"

const EMPTY = "__empty__"

function SelectField({
  id,
  label,
  value,
  options,
  onChange,
  disabled,
  className,
}: {
  id?: string
  label: string
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
  disabled?: boolean
  className?: string
}) {
  const current = options.find((item) => item.value === value)
  return (
    <SelectPrimitive.Root
      value={value === "" ? EMPTY : value}
      onValueChange={(next) => onChange(next === EMPTY ? "" : next)}
      disabled={disabled}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-label={label}
        data-slot="select-trigger"
        className={cn(
          "ui-select flex h-10 items-center justify-between gap-2 rounded-lg border border-input bg-field px-3 text-left text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
      >
        <SelectPrimitive.Value>{current?.label || label}</SelectPrimitive.Value>
        <SelectPrimitive.Icon asChild>
          <HugeiconsIcon icon={UnfoldMoreIcon} strokeWidth={1.5} className="size-4 shrink-0 text-muted-foreground" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          data-slot="select-content"
          position="popper"
          sideOffset={6}
          className="z-[1000] max-h-72 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg"
        >
          <SelectPrimitive.Viewport>
            {options.map((option) => {
              const itemValue = option.value === "" ? EMPTY : option.value
              return (
                <SelectPrimitive.Item
                  key={itemValue}
                  value={itemValue}
                  data-slot="select-item"
                  className="relative flex h-9 cursor-pointer items-center rounded-md pr-8 pl-3 text-sm outline-none select-none data-[disabled]:opacity-50 data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground"
                >
                  <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator className="absolute right-2">
                    <HugeiconsIcon icon={Tick02Icon} strokeWidth={1.5} className="size-4" />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              )
            })}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}

export { SelectField }
