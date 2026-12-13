# Nudi-Compatible Kannada Editor Architecture

## Product goal

Extend the existing KannadaWords application so that a writer familiar with Nudi can move to it without installing or running Nudi. The application must provide a familiar KGP/Nudi keyboard workflow while storing, editing, searching and exporting standard Kannada Unicode.

This is an additive editor capability. Preserve the existing vocabulary explorer, Tab 4 Accha Kannada rewrite workflow, vocabulary data, and browser extension.

## The compatibility contract

“Nudi compatible” means familiarity and migration compatibility, not a runtime dependency on Nudi:

1. **KGP/Nudi keyboard input:** the familiar QWERTY KGP layout is available in the browser. Keystrokes are composed directly into Unicode Kannada.
2. **Legacy document import:** old Nudi-font ASCII text can be imported and converted to Unicode using an explicitly selected/identified encoding profile.
3. **Unicode-first editing:** the editor, matcher, clipboard and saved documents use canonical Unicode. Users do not need Nudi software or legacy fonts to write new documents.
4. **Accha Kannada assistance:** the existing curated vocabulary and suggestion engine operate on the same Unicode text buffer.
5. **Modern output:** save/copy as UTF-8 text and Unicode DOCX. A legacy ASCII export, if ever needed for a specific downstream office system, is an optional adapter and is not required for normal use.

## Architecture

```text
 KGP/Nudi keyboard ───────┐
 InScript / transliteration (later) ─┤
 Unicode paste / dictation ─────────┤
                                    ▼
                         Input adapters
                                    │
 Legacy Nudi TXT / DOCX ──▶ Import + encoding profile
                                    │
                                    ▼
                       Canonical Unicode buffer
                       NFC + grapheme-aware edits
                                    │
                    ┌───────────────┴────────────────┐
                    ▼                                ▼
          Accha Kannada engine                Document editor
       vocabulary + morphology             selection / undo / redo
       contextual suggestions              formatting / file state
                    │                                │
                    └───────────────┬────────────────┘
                                    ▼
                           Unicode output adapters
                        TXT / DOCX / clipboard / print
```

The canonical buffer is the only text representation consumed by the editor and Accha Kannada engine. Input and import adapters must produce Unicode; output adapters must read Unicode. Legacy bytes must never leak into matching or document editing.

## Important distinction: KGP typing versus Nudi legacy encoding

These are separate systems and must not be conflated:

- **KGP keyboard layout** describes which physical key or key sequence produces a Kannada letter, vowel sign or conjunct. It is a live input method. It emits Unicode directly.
- **Nudi legacy ASCII encoding** stores font-specific glyph codes in ordinary text bytes. It is used by some old documents and requires a font-profile-aware converter to recover Unicode.

A writer using KGP in this application should never generate legacy ASCII internally. A legacy document importer is only needed for old files and pasted legacy text.

## Module boundaries

### 1. Canonical Unicode core

Location: `editor-core/unicode.js`

Responsibilities:
- Normalize line endings and text to NFC at defined buffer boundaries.
- Preserve ZWJ/ZWNJ and other meaningful Unicode characters; do not strip them indiscriminately.
- Expose grapheme segmentation and safe cursor/range helpers.
- Keep DOM selection offsets (UTF-16 code units) distinct from user-perceived grapheme offsets.
- Provide pure functions that can be tested in Node without a browser.

All match spans exchanged with the current Accha matcher remain UTF-16 offsets against the exact normalized string being displayed. Never normalize a string after calculating spans without recalculating those spans.

### 2. KGP input method

Location: `editor-core/kgp-ime.js` (next implementation phase)

Responsibilities:
- Implement the verified KGP/Nudi key layout as data, not scattered keydown conditionals.
- Support lower/upper case keys, independent vowels, dependent vowel signs, anusvara, visarga, virama, conjuncts, punctuation and English-mode switching.
- Keep composition state per editor and per insertion point.
- Respect selections, cursor movement, paste, undo/redo and browser/OS IME composition.
- Handle Backspace by grapheme/composition operation, not by deleting an arbitrary UTF-16 code unit.
- Insert Unicode only. Do not install, embed or require a Nudi font.

Do not assume the proposed four-state sketch is a complete KGP specification. Verify every key and transition against a complete KGP chart and representative typing sequences. In particular, distinguish lowercase/uppercase key meanings and the visible-halant behaviour of the shifted halant key.

### 3. Legacy Nudi importer

Location: `editor-core/nudi-import.js` (after KGP input)

Responsibilities:
- Keep each legacy encoding/font profile isolated and versioned.
- Support Nudi 01 e first, after validating the mapping and rules against real sample files; add other Nudi profiles only when separately verified.
- Decode Windows-1252/legacy bytes deliberately. Do not interpret arbitrary Unicode text as Nudi.
- Use longest-match tokenization and ordered reordering rules for split matras, ottakshara markers and arkavattu.
- Preserve English, digits, punctuation and unknown sequences where possible.
- Return conversion diagnostics and an uncertainty report rather than silently guessing.
- Detect mixed Unicode/legacy content and convert only runs identified as legacy.

Do not assume that Nudi 01 e, Nudi Akshara, Baraha, ShreeLipi or every other legacy font share one mapping. Each supported profile needs its own evidence and tests.

### 4. Document import/export

Location: `editor-core/document-io.js` (later phase)

Initial formats:
- UTF-8 `.txt`
- Unicode `.docx`
- Legacy Nudi `.txt` with an explicit encoding selection
- Legacy Nudi `.docx` by examining font metadata on individual Word text runs and converting only the runs using a supported legacy font

DOCX conversion must preserve paragraph/run structure, tables, styles and non-Kannada text. A plain text extractor is not sufficient for a document-preserving migration. Legacy binary `.doc` is not part of the first browser-only release; users should save it as `.docx` in an existing word processor before import, or use a separately validated offline conversion path.

### 5. Accha Kannada engine adapter

The existing vocabulary remains authoritative. The editor must call the same matcher/suggestion contract as Tab 4 and the browser extension; it must not create a second dictionary.

The matcher returns non-destructive spans against the canonical text. A replacement is applied only after an explicit user choice. Morphological analysis must retain the original suffix and only offer inflected replacements that are linguistically supported. Uncertain forms remain suggestions, not automatic edits.

### 6. Editor UI

Add a dedicated Kannada writing workspace without replacing the current Tab 4 workflow. The writing workspace should provide:
- KGP/Nudi input mode as the default, plus English mode.
- Visible keyboard-mode indicator and a compact KGP key reference.
- Unicode document area with proper Kannada font fallback.
- Open, save, copy, undo and redo.
- Legacy import with a preview and explicit conversion confirmation.
- Accha Kannada inline suggestions that do not disrupt typing or formatting.

Keep the existing word explorer and Tab 4 rewrite experience working unchanged during development.

## Privacy and offline operation

- KGP composition, Unicode normalization, matching and legacy conversion run locally in the browser.
- Typing must not send text to the Cloudflare AI Worker.
- If a user explicitly requests contextual AI rewriting, retain the existing disclosure/interaction rules and send only the necessary text.
- Do not upload imported documents for conversion.

## Validation strategy

Create separate fixtures for keyboard input, Unicode editing, legacy conversion and document preservation.

### KGP input tests
- Every key and shifted key from the verified KGP chart.
- Independent vowels versus dependent vowel signs.
- Consonant + virama + consonant sequences.
- Arkavattu/repha and triple conjuncts.
- Backspace at every composition stage.
- Cursor movement, selection replacement, paste, English/Kannada switching and OS IME composition.
- Representative words including ಕನ್ನಡ, ಕರ್ನಾಟಕ, ಸ್ವಾತಂತ್ರ್ಯ, ಅಂತಾರಾಷ್ಟ್ರೀಯ, ಶ್ರೇಷ್ಠ, ಕೃಷ್ಣ and ವೈಶಿಷ್ಟ್ಯ.

### Legacy conversion tests
- A versioned corpus of at least 500 reviewed words and phrases, then full sample documents.
- Nudi 01 e forward conversion and reverse conversion where the source encoding permits it.
- Split vowel signs, left-side matras, ottakshara markers, arkavattu, mixed English/Kannada, digits and punctuation.
- Unknown glyph preservation and explicit diagnostics.
- Round-trip assertions only for the representable subset; not every Unicode string has a legacy Nudi equivalent.

### Editor regression tests
- Existing Tab 4 rewrite and replacement tests remain green.
- Vocabulary counts and source files remain unchanged.
- Typing does not alter document formatting or trigger network requests.
- Save/reopen retains Unicode text and supported document structure.

## Implementation sequence

1. **Foundation (in progress):** canonical Unicode and grapheme utilities with Node tests.
2. **KGP IME:** verified keymap, composition engine, editor integration and key-sequence regression tests.
3. **Dedicated writing workspace:** add the new editor UI without replacing existing tabs.
4. **Nudi 01 e importer:** obtain real sample TXT/DOCX documents, validate font profile and conversion fixtures, then implement.
5. **DOCX preservation:** run-aware import/export with mixed-font handling.
6. **Accha integration:** reuse the existing vocabulary matcher and add morphology only behind regression tests.
7. **Optional legacy export:** implement only if a real downstream workflow requires it.

## Reference and implementation policy

The KGP layout and legacy encoding are documented separately in public references. Use those references to verify behaviour, but implement the modules independently. Do not copy GPL-3.0 converter implementation code into this repository unless the project deliberately adopts compatible licensing and attribution obligations. Record the provenance and scope of every mapping table.

The first supported legacy profile is Nudi 01 e, not an unqualified promise to convert every historical Kannada font.


## Reference material used for verification

- KGP/Nudi keyboard layout reference: https://nudiweb.com/kannada-nudi-typing-keyboard-chart/
- KGP keyboard layout and input-method reference implementation: https://github.com/sanchaya/kannada-font-converter/blob/main/keyboards.html
- Nudi legacy ASCII conversion overview and font-profile caveats: https://nudiweb.com/nudi-ascii-to-unicode/
- Sanchaya converter source license: GPL-3.0. Its code is a research reference only; this project does not copy its implementation.

These references describe different layers: the keyboard chart is for live typing; the legacy converter mapping is for decoding text stored using old font encodings. Both need separate regression fixtures.
