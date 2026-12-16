# Tirulu companion — commercial pilot pointer

KannadaWords is the **vocabulary source of truth**. The maintained browser writing assistant is **Tirulu** in a separate repository:

**https://github.com/tulasi68/kannada-browser-extension** (v7.5.1+)

## Roles

| Project | Owns |
|---------|------|
| **KannadaWords** (this repo) | Curated lexicon, evidence, editorial workflow, full-passage rewrite (Tab 4 / AI Worker) |
| **Tirulu** | Browser integration, per-site opt-in, local exact-form underlines, explicit single-word replacement |

Tirulu consumes a versioned local vocabulary build from this project. It must not maintain a conflicting dictionary.

## Pilot packaging (in the Tirulu repo)

- [PRIVACY.md](https://github.com/tulasi68/kannada-browser-extension/blob/main/PRIVACY.md)
- [STORE_LISTING.md](https://github.com/tulasi68/kannada-browser-extension/blob/main/STORE_LISTING.md)
- [COMMERCIAL_READINESS.md](https://github.com/tulasi68/kannada-browser-extension/blob/main/COMMERCIAL_READINESS.md)
- [docs/editor-compatibility.md](https://github.com/tulasi68/kannada-browser-extension/blob/main/docs/editor-compatibility.md) — log real-editor pilots before claiming support

## Packaging commands (Tirulu repo)

```sh
npm run generate:icons   # requires Pillow
npm test
npm run package          # → dist/tirulu-extension.zip
```

## Claims policy

- Do **not** claim Google Docs or complex CMS support until a pilot is logged in Tirulu’s editor-compatibility file.
- Passage rewrite on the KannadaWords website and word-level assistance in Tirulu remain distinct products.
