import { Fragment, type ReactNode } from "react";

function pushText(nodes: ReactNode[], text: string, keyPrefix: string, index: number) {
  if (text.length > 0) {
    nodes.push(<Fragment key={`${keyPrefix}-t-${index}`}>{text}</Fragment>);
  }
}

/**
 * Parses a safe subset of inline markdown (**bold**, *italic*, `code`) into React nodes.
 * Plain text and any HTML-like characters remain raw text nodes so React escapes them.
 */
export function renderInlineFormattedText(text: string, keyPrefix = "inline"): ReactNode[] {
  const nodes: ReactNode[] = [];
  let cursor = 0;
  let plainBuffer = "";
  let tokenIndex = 0;

  while (cursor < text.length) {
    const ch = text[cursor];

    if (ch === "`") {
      const end = text.indexOf("`", cursor + 1);
      if (end > cursor + 1) {
        pushText(nodes, plainBuffer, keyPrefix, tokenIndex);
        plainBuffer = "";
        tokenIndex += 1;
        const codeText = text.slice(cursor + 1, end);
        nodes.push(
          <code
            key={`${keyPrefix}-c-${tokenIndex}`}
            className="rounded-control bg-bg border border-border px-1.5 py-0.5 font-mono text-small text-ink"
          >
            {codeText}
          </code>,
        );
        cursor = end + 1;
        continue;
      }
    }

    if (text.startsWith("**", cursor)) {
      const end = text.indexOf("**", cursor + 2);
      if (end > cursor + 2) {
        pushText(nodes, plainBuffer, keyPrefix, tokenIndex);
        plainBuffer = "";
        tokenIndex += 1;
        const boldText = text.slice(cursor + 2, end);
        nodes.push(
          <strong key={`${keyPrefix}-b-${tokenIndex}`} className="font-semibold text-ink">
            {renderInlineFormattedText(boldText, `${keyPrefix}-b-${tokenIndex}`)}
          </strong>,
        );
        cursor = end + 2;
        continue;
      }
    }

    if (ch === "*") {
      const end = findSingleAsteriskClose(text, cursor + 1);
      if (end > cursor + 1) {
        pushText(nodes, plainBuffer, keyPrefix, tokenIndex);
        plainBuffer = "";
        tokenIndex += 1;
        const italicText = text.slice(cursor + 1, end);
        nodes.push(
          <em key={`${keyPrefix}-i-${tokenIndex}`} className="italic">
            {renderInlineFormattedText(italicText, `${keyPrefix}-i-${tokenIndex}`)}
          </em>,
        );
        cursor = end + 1;
        continue;
      }
    }

    plainBuffer += ch ?? "";
    cursor += 1;
  }

  pushText(nodes, plainBuffer, keyPrefix, tokenIndex + 1);
  return nodes;
}

function findSingleAsteriskClose(text: string, start: number): number {
  let index = start;
  while (index < text.length) {
    if (text.startsWith("**", index)) {
      index += 2;
      continue;
    }
    if (text[index] === "*") {
      return index;
    }
    index += 1;
  }
  return -1;
}
