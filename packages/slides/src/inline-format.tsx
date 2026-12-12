import { Fragment, type ReactNode } from "react";

function pushText(nodes: ReactNode[], text: string, keyPrefix: string, index: number) {
  if (text.length > 0) {
    nodes.push(<Fragment key={`${keyPrefix}-t-${index}`}>{text}</Fragment>);
  }
}

/**
 * Parses inline **bold** and *italic* formatting safely into React nodes.
 */
export function renderSlideInlineText(text: string, keyPrefix = "slide-inline"): ReactNode[] {
  const nodes: ReactNode[] = [];
  let cursor = 0;
  let plainBuffer = "";
  let tokenIndex = 0;

  while (cursor < text.length) {
    const ch = text[cursor];

    if (text.startsWith("**", cursor)) {
      const end = text.indexOf("**", cursor + 2);
      if (end > cursor + 2) {
        pushText(nodes, plainBuffer, keyPrefix, tokenIndex);
        plainBuffer = "";
        tokenIndex += 1;
        const boldText = text.slice(cursor + 2, end);
        nodes.push(
          <strong key={`${keyPrefix}-b-${tokenIndex}`} className="font-semibold">
            {renderSlideInlineText(boldText, `${keyPrefix}-b-${tokenIndex}`)}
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
            {renderSlideInlineText(italicText, `${keyPrefix}-i-${tokenIndex}`)}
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
