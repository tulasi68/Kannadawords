/* Canonical Kannada Unicode utilities shared by the editor and language tools.
 * Pure JavaScript; no network, font, or Nudi runtime dependency.
 */
(function attachKannadaEditorUnicode(root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.KannadaEditorUnicode = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function createKannadaEditorUnicode() {
  "use strict";

  const KANNADA_START = 0x0C80;
  const KANNADA_END = 0x0CFF;
  const MARK_RE = /\p{Mark}/u;
  const segmenter = typeof Intl !== "undefined" && typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter("kn", { granularity: "grapheme" })
    : null;

  function normalizeText(value) {
    return String(value ?? "").replace(/\r\n?/g, "\n").normalize("NFC");
  }

  function isKannadaCodePoint(value) {
    const codePoint = typeof value === "number"
      ? value
      : String(value ?? "").codePointAt(0);
    return Number.isInteger(codePoint) && codePoint >= KANNADA_START && codePoint <= KANNADA_END;
  }

  function containsKannada(value) {
    for (const character of String(value ?? "")) {
      if (isKannadaCodePoint(character)) return true;
    }
    return false;
  }

  function isExtend(character) {
    const codePoint = character.codePointAt(0);
    if (character === "\u200C" || character === "\u200D") return true;
    if (codePoint >= 0xFE00 && codePoint <= 0xFE0F) return true;
    if (codePoint >= 0xE0100 && codePoint <= 0xE01EF) return true;
    try {
      return MARK_RE.test(character);
    } catch {
      return (codePoint >= 0x0C00 && codePoint <= 0x0C04) ||
        (codePoint >= 0x0C3E && codePoint <= 0x0C56) ||
        (codePoint >= 0x0C62 && codePoint <= 0x0C63) ||
        (codePoint >= 0x0CBC && codePoint <= 0x0CCD);
    }
  }

  function mergeKannadaConjuncts(segments) {
    const merged = [];
    for (const segment of segments) {
      const previous = merged[merged.length - 1] || "";
      const previousLast = previous.at(-1) || "";
      const previousBeforeJoiner = previousLast === "\u200C" || previousLast === "\u200D"
        ? previous.slice(0, -1).at(-1) || ""
        : previousLast;
      const previousEndsInVirama = previousBeforeJoiner === "\u0CCD";
      const firstCodePoint = segment.codePointAt(0);
      const startsWithKannadaConsonant =
        (firstCodePoint >= 0x0C95 && firstCodePoint <= 0x0CB9) || firstCodePoint === 0x0CDE;
      if (previousEndsInVirama && startsWithKannadaConsonant) {
        merged[merged.length - 1] += segment;
      } else {
        merged.push(segment);
      }
    }
    return merged;
  }

  function splitGraphemes(value) {
    const text = normalizeText(value);
    if (!text) return [];
    if (segmenter) {
      return mergeKannadaConjuncts(Array.from(segmenter.segment(text), item => item.segment));
    }

    // Conservative fallback for older runtimes: keep combining marks,
    // joiners and consonants following a virama with the current cluster.
    const result = [];
    let cluster = "";
    let previousWasViramaOrJoiner = false;
    for (const character of text) {
      const codePoint = character.codePointAt(0);
      const isVirama = codePoint === 0x0CCD;
      if (!cluster) {
        cluster = character;
      } else if (isExtend(character) || previousWasViramaOrJoiner) {
        cluster += character;
      } else {
        result.push(cluster);
        cluster = character;
      }
      previousWasViramaOrJoiner = isVirama || codePoint === 0x200C || codePoint === 0x200D;
    }
    if (cluster) result.push(cluster);
    return result;
  }

  function graphemeBoundaries(value) {
    const clusters = splitGraphemes(value);
    const boundaries = [0];
    let offset = 0;
    for (const cluster of clusters) {
      offset += cluster.length;
      boundaries.push(offset);
    }
    return boundaries;
  }

  function getGraphemeCount(value) {
    return splitGraphemes(value).length;
  }

  function clampInteger(value, min, max) {
    const number = Number.isFinite(Number(value)) ? Math.trunc(Number(value)) : min;
    return Math.max(min, Math.min(max, number));
  }

  function clampCodeUnitOffset(value, offset, bias = "nearest") {
    const boundaries = graphemeBoundaries(value);
    const target = clampInteger(offset, 0, boundaries[boundaries.length - 1]);
    let low = 0;
    let high = boundaries.length - 1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      if (boundaries[middle] === target) return target;
      if (boundaries[middle] < target) low = middle + 1;
      else high = middle - 1;
    }
    const before = boundaries[Math.max(0, high)];
    const after = boundaries[Math.min(boundaries.length - 1, low)];
    if (bias === "floor") return before;
    if (bias === "ceil") return after;
    return target - before <= after - target ? before : after;
  }

  function graphemeToCodeUnitOffset(value, graphemeOffset) {
    const boundaries = graphemeBoundaries(value);
    const index = clampInteger(graphemeOffset, 0, boundaries.length - 1);
    return boundaries[index];
  }

  function codeUnitToGraphemeOffset(value, codeUnitOffset, bias = "nearest") {
    const boundaries = graphemeBoundaries(value);
    const safeOffset = clampCodeUnitOffset(value, codeUnitOffset, bias);
    const index = boundaries.indexOf(safeOffset);
    return index < 0 ? 0 : index;
  }

  function replaceCodeUnitRange(value, start, end, replacement) {
    const text = normalizeText(value);
    const safeStart = clampCodeUnitOffset(text, Math.min(start, end), "floor");
    const safeEnd = clampCodeUnitOffset(text, Math.max(start, end), "ceil");
    const inserted = normalizeText(replacement);
    const normalizedPrefix = normalizeText(text.slice(0, safeStart) + inserted);
    const nextText = normalizeText(normalizedPrefix + text.slice(safeEnd));
    const caret = clampCodeUnitOffset(nextText, normalizedPrefix.length, "nearest");
    return {
      text: nextText,
      caret,
      replacedRange: { start: safeStart, end: safeEnd }
    };
  }

  function replaceGraphemeRange(value, start, end, replacement) {
    const text = normalizeText(value);
    const startOffset = graphemeToCodeUnitOffset(text, Math.min(start, end));
    const endOffset = graphemeToCodeUnitOffset(text, Math.max(start, end));
    return replaceCodeUnitRange(text, startOffset, endOffset, replacement);
  }

  return Object.freeze({
    normalizeText,
    isKannadaCodePoint,
    containsKannada,
    splitGraphemes,
    graphemeBoundaries,
    getGraphemeCount,
    clampCodeUnitOffset,
    graphemeToCodeUnitOffset,
    codeUnitToGraphemeOffset,
    replaceCodeUnitRange,
    replaceGraphemeRange
  });
});
