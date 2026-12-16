import { Fragment, type ReactNode } from 'react';
import { BlockMath, InlineMath } from 'react-katex';

/**
 * Tokenize $$block$$, $inline$, **bold**, and *italic* left-to-right.
 * Math delimiters appear first so asterisks inside math (e.g. $a^*$, $a * b$) are never treated as emphasis.
 */
const INLINE_TOKEN =
  /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|\*\*\S(?:[^*\n]*\S)?\*\*|\*\S(?:[^*\n]*\S)?\*)/g;

/**
 * Renders guide, problem, and UI copy with KaTeX math islands and lightweight inline emphasis:
 * - `$a_r = v^2/R$` → inline KaTeX
 * - `$$E = K + U$$` → display KaTeX
 * - `**bold**` and `*italic*` → `<strong>` / `<em>` (may contain inline `$...$` math)
 */
export function MathText({ text }: { text: string }): ReactNode {
  if (!text.includes('$') && !text.includes('*')) return text;

  const parts = text.split(INLINE_TOKEN);
  return parts.map((part, i) => {
    if (!part) return null;
    if (part.startsWith('$$') && part.endsWith('$$') && part.length >= 4) {
      return <BlockMath key={i} math={part.slice(2, -2).trim()} />;
    }
    if (part.startsWith('$') && part.endsWith('$') && part.length >= 3) {
      return <InlineMath key={i} math={part.slice(1, -1).trim()} />;
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 5) {
      return (
        <strong key={i}>
          <MathText text={part.slice(2, -2)} />
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length >= 3) {
      return (
        <em key={i}>
          <MathText text={part.slice(1, -1)} />
        </em>
      );
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}
