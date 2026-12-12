// Selection offsets count UTF-16 code units, but each localized digit is one anchor.
function nextWidth(text: string, index: number) {
  return text.codePointAt(index)! > 0xffff ? 2 : 1;
}

function previousWidth(text: string, end: number) {
  const last = text.charCodeAt(end - 1);
  return last >= 0xdc00 && last <= 0xdfff ? 2 : 1;
}

export function countAnchored(
  display: string,
  upTo: number,
  thousandsSeparator: string,
): number {
  const limit = Math.min(upTo, display.length);
  let count = 0;
  for (let i = 0; i < limit; ) {
    if (thousandsSeparator && display.startsWith(thousandsSeparator, i)) {
      i += thousandsSeparator.length;
    } else {
      count++;
      i += nextWidth(display, i);
    }
  }
  return count;
}

export function findCursorAt(
  display: string,
  anchorCount: number,
  thousandsSeparator: string,
): number {
  if (anchorCount <= 0) return 0;
  let count = 0;
  for (let i = 0; i < display.length; ) {
    if (thousandsSeparator && display.startsWith(thousandsSeparator, i)) {
      i += thousandsSeparator.length;
    } else {
      count++;
      i += nextWidth(display, i);
      if (count === anchorCount) return i;
    }
  }
  return display.length;
}

// Count from end is the stable side when user is typing — chars after the cursor
// rarely change shape, so we anchor the cursor to "how many tokens are after me".
function countAnchoredFromEnd(
  display: string,
  fromPos: number,
  thousandsSeparator: string,
): number {
  if (fromPos >= display.length) return 0;
  let count = 0;
  for (let i = display.length; i > Math.max(0, fromPos); ) {
    if (thousandsSeparator && display.endsWith(thousandsSeparator, i)) {
      i -= thousandsSeparator.length;
    } else {
      count++;
      i -= previousWidth(display, i);
    }
  }
  return count;
}

function findCursorFromEnd(
  display: string,
  anchoredFromEnd: number,
  thousandsSeparator: string,
): number {
  if (anchoredFromEnd <= 0) return display.length;
  let count = 0;
  for (let i = display.length; i > 0; ) {
    if (thousandsSeparator && display.endsWith(thousandsSeparator, i)) {
      i -= thousandsSeparator.length;
    } else {
      count++;
      i -= previousWidth(display, i);
      if (count === anchoredFromEnd) return i;
    }
  }
  return 0;
}

export function reposition(args: {
  before: string;
  beforeCursor: number;
  after: string;
  thousandsSeparator: string;
}): number {
  const { before, beforeCursor, after, thousandsSeparator } = args;
  const fromEnd = countAnchoredFromEnd(
    before,
    beforeCursor,
    thousandsSeparator,
  );
  return findCursorFromEnd(after, fromEnd, thousandsSeparator);
}

export function isThousandSepBeforeCursor(
  display: string,
  cursor: number,
  thousandsSeparator: string,
): boolean {
  if (!thousandsSeparator || cursor <= 0) return false;
  return display.endsWith(thousandsSeparator, cursor);
}
