const test = require("node:test");
const assert = require("node:assert/strict");
const Unicode = require("../editor-core/unicode.js");

test("normalizes line endings and canonical Unicode to NFC", () => {
  assert.equal(Unicode.normalizeText("one\r\ntwo\rthree"), "one\ntwo\nthree");
  assert.equal(Unicode.normalizeText("e\u0301"), "é");
  assert.equal(Unicode.normalizeText("ಕನ್ನಡ"), "ಕನ್ನಡ");
});

test("recognizes Kannada code points without rejecting mixed-script text", () => {
  assert.equal(Unicode.containsKannada("Kannada ಕನ್ನಡ 123"), true);
  assert.equal(Unicode.containsKannada("English only 123"), false);
  assert.equal(Unicode.isKannadaCodePoint("ಕ"), true);
  assert.equal(Unicode.isKannadaCodePoint("A"), false);
});

test("keeps Kannada virama conjuncts together for cursor and deletion operations", () => {
  const conjunct = "ಕ್" + "ಕ";
  const clusters = Unicode.splitGraphemes(conjunct);
  assert.deepEqual(clusters, ["ಕ್ಕ"]);
  assert.equal(Unicode.getGraphemeCount(conjunct), 1);
  assert.equal(Unicode.clampCodeUnitOffset(conjunct, 1, "floor"), 0);
  assert.equal(Unicode.clampCodeUnitOffset(conjunct, 1, "ceil"), conjunct.length);
});

test("merges chained conjuncts while preserving the original Unicode text", () => {
  const word = "ಶ್ರೇಷ್ಠ";
  const clusters = Unicode.splitGraphemes(word);
  assert.equal(clusters.join(""), word);
  assert.ok(clusters.length < Array.from(word).length);
});

test("maps grapheme offsets to UTF-16 offsets and back", () => {
  const text = "ಕನ್ನಡ";
  const boundaries = Unicode.graphemeBoundaries(text);
  assert.equal(boundaries[0], 0);
  assert.equal(boundaries[boundaries.length - 1], text.length);
  assert.equal(Unicode.graphemeToCodeUnitOffset(text, 0), 0);
  assert.equal(Unicode.graphemeToCodeUnitOffset(text, Unicode.getGraphemeCount(text)), text.length);
  assert.equal(Unicode.codeUnitToGraphemeOffset(text, 0), 0);
});

test("replaces complete grapheme ranges and returns a safe caret position", () => {
  const conjunct = "ಕ್" + "ಕ";
  const result = Unicode.replaceCodeUnitRange(conjunct, 1, 2, "ಗ");
  assert.equal(result.text, "ಗ");
  assert.equal(result.caret, 1);
  assert.deepEqual(result.replacedRange, { start: 0, end: conjunct.length });

  const byGrapheme = Unicode.replaceGraphemeRange("ಕನ್ನಡ", 1, 2, "ಕರ");
  assert.equal(byGrapheme.text, "ಕಕರಡ");
  assert.ok(result.caret <= result.text.length);
});

test("preserves meaningful joiners in canonical text", () => {
  const value = "ಕ್\u200Dಕ ಮತ್ತು ಕ್\u200Cಕ";
  assert.equal(Unicode.normalizeText(value), value);
});
