
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { HugeiconsIcon } from "@hugeicons/react"
import { Cancel01Icon, Search01Icon } from "@/lib/hugeicons"

function SearchField({
  label,
  value,
  onChange,
  placeholder,
  id,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  id?: string
}) {
  return (
    <div className="ui-search relative min-w-0">
      <HugeiconsIcon icon={Search01Icon} strokeWidth={1.5} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        id={id}
        type="search"
        aria-label={label}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className={value ? "pl-9 pr-9" : "pl-9"}
      />
      {value ? (
        <Button variant="bare" className="absolute top-1/2 right-1 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground" aria-label="清除搜索" onClick={() => onChange("")}>
          <HugeiconsIcon icon={Cancel01Icon} strokeWidth={1.5} className="size-3.5" />
        </Button>
      ) : null}
    </div>
  )
}

export { SearchField }
