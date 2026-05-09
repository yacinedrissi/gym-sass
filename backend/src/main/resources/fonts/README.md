# Bundled fonts

Drop TTF/OTF font files here so the PDF renderer can find them.

## Required for Arabic invoices

Arabic invoices need a font that supports Arabic glyph shaping. Without it,
Arabic PDFs will render with placeholder squares.

**Recommended**: Noto Sans Arabic (free, by Google).

```bash
# Download and place at this exact path:
curl -L -o NotoSansArabic-Regular.ttf \
  https://github.com/notofonts/arabic/raw/main/fonts/NotoSansArabic/hinted/ttf/NotoSansArabic-Regular.ttf
```

Or grab it from https://fonts.google.com/noto/specimen/Noto+Sans+Arabic

The file must be named exactly `NotoSansArabic-Regular.ttf` and live in this
folder. The PDF service looks it up via `classpath:/fonts/NotoSansArabic-Regular.ttf`.

## English / French

No additional font files needed — Helvetica is built in.
