/* Source panel with syntax highlighting.
 *
 * Shiki is loaded on demand: the workbench only pays for the grammar and the
 * TextMate engine once someone opens the 源代码 tab. Until it arrives — or if
 * the grammar fails — the code renders as plain text, so the panel never
 * flashes empty or changes height. Tokenized results are cached by source
 * string, which makes switching versions and re-entering the tab instant. */
import {Fragment, useEffect, useRef, useState} from 'react';
import {startCodeTheme} from './code-theme';

type Token = {content: string; color?: string; fontStyle?: number};
type Lines = Token[][];

type Highlighter = {codeToTokens: (code: string, options: {lang: string; theme: string}) => {tokens: Lines}};

let highlighter: Promise<Highlighter> | null = null;
const cache = new Map<string, Lines>();

function loadHighlighter() {
  highlighter ??= (async () => {
    const [{createHighlighterCoreSync}, {createJavaScriptRegexEngine}, tsx] = await Promise.all([
      import('shiki/core'),
      import('shiki/engine/javascript'),
      import('shiki/langs/tsx.mjs'),
    ]);
    return createHighlighterCoreSync({
      themes: [startCodeTheme],
      langs: [tsx.default],
      engine: createJavaScriptRegexEngine({forgiving: true}),
    }) as unknown as Highlighter;
  })();
  return highlighter;
}

/** TextMate font-style bits: 1 italic, 2 bold, 4 underline. */
function style(flags: number | undefined, color: string | undefined) {
  if (!flags) return {color};
  return {
    color,
    fontStyle: flags & 1 ? 'italic' : undefined,
    fontWeight: flags & 2 ? 600 : undefined,
    textDecoration: flags & 4 ? 'underline' : undefined,
  } as const;
}

export function CodeView({code, placeholder, enabled}: {code: string; placeholder: string; enabled: boolean}) {
  const [lines, setLines] = useState<Lines | null>(() => (code ? cache.get(code) ?? null : null));
  const wanted = useRef(code);

  useEffect(() => {
    wanted.current = code;
    if (!code) return setLines(null);
    const ready = cache.get(code);
    if (ready) return setLines(ready);
    setLines(null);
    if (!enabled) return;
    let dropped = false;
    loadHighlighter()
      .then(engine => {
        const next = engine.codeToTokens(code, {lang: 'tsx', theme: startCodeTheme.name}).tokens;
        cache.set(code, next);
        if (!dropped && wanted.current === code) setLines(next);
      })
      .catch(() => {
        /* Highlighting is decoration; a grammar failure keeps the plain text. */
      });
    return () => {
      dropped = true;
    };
  }, [code, enabled]);

  return (
    <pre className="code-view" tabIndex={0} data-highlighted={lines ? 'true' : undefined}>
      <code>
        {!code ? (
          <span className="code-placeholder">{placeholder}</span>
        ) : !lines ? (
          code
        ) : (
          lines.map((line, index) => (
            <Fragment key={index}>
              {index > 0 ? '\n' : null}
              {line.map((token, offset) => (
                <span key={offset} style={style(token.fontStyle, token.color)}>
                  {token.content}
                </span>
              ))}
            </Fragment>
          ))
        )}
      </code>
    </pre>
  );
}
