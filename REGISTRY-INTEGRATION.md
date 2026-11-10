# Official Beautiful UI registry integration — 2026-11-06

Source: https://github.com/slev12397/beautiful-ui and https://www.beautifului.dev/r/registry.json (not beautiful-ui.dev).

Before this change, Start had Vite/React 18/TypeScript and plain CSS; no Tailwind, shadcn components.json or path alias. Added Tailwind 4.3.4 / @tailwindcss/vite 4.3.4, components.json, @ alias, and cn utility (clsx 2.1.1 + tailwind-merge 3.7.0). Installed class-variance-authority 0.7.1 and shadow-plugin 2.1.1. Lockfile records versions; npm reported 0 vulnerabilities. No Central Icons dependency installed.

Executed official CLI: `npx --yes shadcn@latest add https://www.beautifului.dev/r/button.json --yes`. It created src/components/atoms/Button.tsx and src/app/beautifui/foundation.css. The Button file equals registry content byte-for-byte. Registry JSON evidence is preserved under vendor/beautiful-ui/registry. MIT notice remains under vendor/beautiful-ui/LICENSE.

ActionButton now wraps the real registry Button, mapping solid/borderless/default to primary/quiet/secondary and adding application loading state. New task, generation, modification, retry, export and workspace actions use this component. Existing application CSS keeps established dimensions/colors. This supersedes earlier documentation saying the independent Button source was unavailable.

Foundation compatibility: registry foundation currently includes a stray closing brace after `.records-footer-hint`, page-wide backgrounds, focus resets, and Tailwind preflight. The registry does not declare its shadow-plugin CSS import as an npm dependency. We preserved that generated source unmodified for audit; importing it directly would be unsuitable here. src/registry-foundation.css imports Tailwind theme/utilities and shadow-plugin, retains the actual foundation @theme mappings, and scopes light/dark tokens to .bui-action / .immersive-home .bui-action. It excludes the malformed and gallery-wide base sections and preflight. Tailwind scans only installed atom sources. main.tsx actually imports this integration stylesheet. This is a documented compatibility adaptation, not an unchanged full-foundation install.

Other components remain deliberate adaptations: Picker has business options and keyboard handling; Disclosure has actual content and inert hidden links. Official ThinkingState contains scripted demonstration timing; ApprovalCard represents approvals not present in this app. No demonstration approval, reasoning or model menu is installed merely to increase registry coverage. Semi TextArea, Tag, Spin, Toast and Tooltip remain. Generated pages still use Semi/JF Matrix. Central Icons remains excluded: independent paid licensing has not been confirmed for this project; existing MIT Semi icons retained.

No visual algorithm change, data migration, deployment or repository push. Generation isolation is unchanged (import restrictions, browser CSP/network restrictions, not an OS VM).

Validation: build and 10 automated tests passed; homepage, UI, disclosure and picker browser reviews passed (1440/1024/768/390 widths, keyboard, reduced motion, draft persistence, duplicate-submit prevention). Screenshot inspected after registry integration; original fullscreen visual remains unchanged. Dependency metadata: Tailwind, shadow-plugin, clsx and tailwind-merge MIT; class-variance-authority Apache-2.0. The generated Button is byte-identical to its downloaded registry file.

Foundation defect confirmed independently with PostCSS parser: `Unexpected }` at line 427 of the unmodified generated foundation.css. That original is intentionally not a build entry; registry-foundation.css is the working compatibility layer.

Additional registry audit: SearchList exposes items/labels but keeps query internally and has no controlled query or result-selection callback; Start needs cross-panel filtering and clear/focus behavior. FineTuneCard is a complete tuning panel with numeric fields and internal type state, not a controlled version/task picker. ThinkingState still uses useSequence(STAGES) to decide working/completion independent of real Agent progress. SidebarNav registry directly declares the paid Central Icons package. Their downloaded JSON files are preserved; none is blindly installed.

Real e2e passed: generation with typecheck/screenshots, modification, two-version switch, preview-state preservation, ZIP with report/screenshots/design evidence, reload persistence, no page exceptions. Initial attempts found the previous test server stopped; after restarting 4318 the complete checks passed.
