/* Start code theme.
 *
 * Shiki needs a TextMate theme; the workbench palette lives in oklch CSS
 * variables that TextMate cannot read, so the token colors are the sRGB
 * equivalents of `--ink`, `--accent-ink`, `--green`, `--orange` and `--ink-3`.
 * Keep this list short: one hue per meaning, no decoration that the workbench
 * itself would not use. */
const ink = '#d6dade';
const dim = '#6c6f75';

export const startCodeTheme = {
  name: 'start-dark',
  type: 'dark' as const,
  colors: {
    'editor.background': '#0a0d10',
    'editor.foreground': ink,
  },
  settings: [
    {settings: {background: '#0a0d10', foreground: ink}},
    // Comments sit furthest back: they are read last, if at all.
    {scope: ['comment', 'punctuation.definition.comment'], settings: {foreground: dim, fontStyle: 'italic'}},
    // Strings carry the meaning of a design's copy, so they get the workbench green.
    {scope: ['string', 'string.quoted', 'punctuation.definition.string'], settings: {foreground: '#8ed3a8'}},
    // Literals and numbers: amber, the same accent the workbench uses for counts.
    {scope: ['constant.numeric', 'constant.language', 'constant.character.escape'], settings: {foreground: '#e0a878'}},
    // Blue is reserved for the words that change what the code does.
    {
      scope: ['keyword', 'storage', 'keyword.control', 'storage.type', 'storage.modifier'],
      settings: {foreground: '#8ab4f0'},
    },
    // Called names and declarations read as one group.
    {scope: ['entity.name.function', 'support.function', 'variable.function'], settings: {foreground: '#e6c98b'}},
    // Types, JSX tags and component names: the shape of the tree.
    {
      scope: ['entity.name.type', 'entity.name.tag', 'support.class', 'support.type', 'support.class.component'],
      settings: {foreground: '#8fd4dd'},
    },
    // Properties and JSX attributes are quieter than the values they hold.
    {
      scope: ['entity.name.type.class', 'variable.other.property', 'support.type.property-name', 'meta.object-literal.key'],
      settings: {foreground: '#c3c8ce'},
    },
    {scope: ['punctuation', 'meta.brace', 'keyword.operator'], settings: {foreground: '#8b9299'}},
  ],
};
