import fs from 'node:fs';
import path from 'node:path';
import katex from 'katex';
import { render } from '@testing-library/react';
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { MathText } from '../src/components/MathText';
import { simulations } from '../src/content/simulations';
import { problemSets } from '../src/content/problemSets';
import { homeworkBySet } from '../src/content/multistepProblems';
import { predictionChallenges } from '../src/content/predictionChallenges';
import { teacherWriteups } from '../src/content/teacherWriteups';
import { forTeachers } from '../src/content/forTeachers';

const MATH_CHUNK = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;

function collectStrings(value: unknown, keyPath: string, out: { path: string; text: string }[] = []) {
  if (typeof value === 'string') {
    out.push({ path: keyPath, text: value });
    return out;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => collectStrings(item, `${keyPath}[${idx}]`, out));
    return out;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (
        k === 'id' ||
        k === 'slug' ||
        k === 'simSlug' ||
        k === 'simPath' ||
        k === 'guidePath' ||
        k === 'url' ||
        k === 'figure' ||
        k === 'icon' ||
        k === 'topicGroup' ||
        k === 'kind' ||
        k === 'simParams' ||
        k === 'params' ||
        k === 'testSetup'
      ) {
        continue;
      }
      collectStrings(v, `${keyPath}.${k}`, out);
    }
  }
  return out;
}

function walkTsx(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkTsx(full, out);
    else if (full.endsWith('.tsx')) out.push(full);
  }
  return out;
}

describe('suite-wide KaTeX math typesetting integrity', () => {
  const allStrings = [
    ...collectStrings(simulations, 'simulations'),
    ...collectStrings(problemSets, 'problemSets'),
    ...collectStrings(homeworkBySet, 'homeworkBySet'),
    ...collectStrings(predictionChallenges, 'predictionChallenges'),
    ...collectStrings(teacherWriteups, 'teacherWriteups'),
    ...collectStrings(forTeachers, 'forTeachers'),
  ];

  it('has zero malformed $ delimiters, zero JS backslash-escape corruption, and zero KaTeX parse errors across all content', () => {
    const errors: string[] = [];

    for (const { path: itemPath, text } of allStrings) {
      if (/[\t\v\f\r\b]/.test(text)) {
        errors.push(`CTRL_CHAR at ${itemPath}: ${JSON.stringify(text.slice(0, 120))}`);
      }

      const parts = text.split(MATH_CHUNK);
      for (const part of parts) {
        const isBlock = part.startsWith('$$') && part.endsWith('$$') && part.length >= 4;
        const isInline = !isBlock && part.startsWith('$') && part.endsWith('$') && part.length >= 3;

        if (isBlock || isInline) {
          const expr = (isBlock ? part.slice(2, -2) : part.slice(1, -1)).trim();
          if (/\\\\[a-zA-Z]/.test(expr)) {
            errors.push(`DOUBLE_BS at ${itemPath}: ${expr}`);
          }
          try {
            katex.renderToString(expr, { displayMode: isBlock, throwOnError: true, strict: 'ignore' });
          } catch (err) {
            errors.push(`KATEX_ERR at ${itemPath}: "${expr}" -> ${(err as Error).message}`);
          }
        } else if (part.includes('$')) {
          errors.push(`UNMATCHED_$ at ${itemPath}: ${JSON.stringify(text.slice(0, 140))}`);
        } else if (/\\[a-zA-Z]{2,}/.test(part)) {
          errors.push(`RAW_LATEX_OUTSIDE_$ at ${itemPath}: ${JSON.stringify(part.slice(0, 140))}`);
        }
      }
    }

    expect(errors).toEqual([]);
  });

  it('has zero KaTeX parse errors in static InlineMath and BlockMath props across TSX files', () => {
    const srcRoot = path.resolve(__dirname, '../src');
    const files = walkTsx(srcRoot);
    const errors: string[] = [];

    for (const file of files) {
      const source = fs.readFileSync(file, 'utf8');
      const rel = path.relative(srcRoot, file);

      // Static JSX double-quoted attribute math="..." (raw LaTeX, no JS escape interpretation)
      for (const m of source.matchAll(/<(InlineMath|BlockMath)\s+math="([^"]+)"/g)) {
        const displayMode = m[1] === 'BlockMath';
        const expr = m[2];
        try {
          katex.renderToString(expr, { displayMode, throwOnError: true, strict: 'ignore' });
        } catch (err) {
          errors.push(`${rel} <${m[1]}> "${expr}" -> ${(err as Error).message}`);
        }
      }
    }

    expect(errors).toEqual([]);
  });

  it('renders MathText inline math, display math, and bold/italic emphasis without raw delimiters', () => {
    const sample =
      'Change **Block mass $m$** and watch $\\vec{f}_s$ reverse *relative to $m_2$* while $a * b$ stays intact.';
    const { container } = render(createElement(MathText, { text: sample }));

    expect(container.querySelectorAll('.katex-error')).toHaveLength(0);
    expect(container.querySelectorAll('.katex')).toHaveLength(4);
    expect(container.querySelector('strong')?.textContent).toContain('Block mass');
    expect(container.querySelector('em')?.textContent).toContain('relative to');
    expect(container.textContent).not.toContain('**');
    expect(container.textContent).not.toContain('$');
  });
});
