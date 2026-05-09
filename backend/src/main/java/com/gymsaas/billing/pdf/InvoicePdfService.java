package com.gymsaas.billing.pdf;

import com.gymsaas.billing.Invoice;
import com.gymsaas.billing.InvoiceLineItem;
import com.gymsaas.tenant.Gym;
import com.lowagie.text.*;
import com.lowagie.text.alignment.HorizontalAlignment;
import com.lowagie.text.pdf.BaseFont;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/**
 * Renders an {@link Invoice} as a PDF document. Supports EN, FR, and AR (RTL).
 *
 * <p>Font strategy:
 * <ul>
 *   <li>For EN/FR we use the built-in Helvetica family (no embedded font needed).</li>
 *   <li>For AR we attempt to load a bundled Noto Sans Arabic TTF from
 *       {@code classpath:fonts/NotoSansArabic-Regular.ttf}. If the font isn't
 *       present, we fall back to Helvetica with a warning logged — the PDF will
 *       render but Arabic glyphs may not be shaped correctly. Drop the TTF file
 *       in {@code src/main/resources/fonts/} to enable proper Arabic rendering.</li>
 * </ul>
 *
 * <p>This implementation uses OpenPDF (Apache 2 fork of iText 4). It is
 * intentionally self-contained — no Thymeleaf or HTML conversion — for fewer
 * moving parts and faster rendering.
 */
@Slf4j
@Component
@lombok.RequiredArgsConstructor
public class InvoicePdfService {

    private final com.gymsaas.upload.FileStorageService storage;

    private static final String ARABIC_FONT_PATH = "/fonts/NotoSansArabic-Regular.ttf";

    private static final Color INK = new Color(20, 20, 20);
    private static final Color MUTED = new Color(120, 120, 120);
    private static final Color LINE = new Color(220, 220, 220);
    private static final Color ACCENT = new Color(230, 57, 70);
    private static final Color HEADER_BG = new Color(245, 241, 232);

    public byte[] render(Invoice invoice, Gym gym) {
        String locale = invoice.getLocale() != null ? invoice.getLocale() : "en";
        boolean rtl = InvoiceI18n.isRtl(locale);

        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4, 40, 40, 40, 40);
            PdfWriter writer = PdfWriter.getInstance(doc, out);
            if (rtl) {
                writer.setRunDirection(PdfWriter.RUN_DIRECTION_RTL);
            }
            doc.open();

            Fonts fonts = loadFonts(rtl);

            renderHeader(doc, invoice, gym, fonts, locale);
            doc.add(new Paragraph("\n"));

            // Optional free-text header configured per-gym (Settings → Invoice).
            // Sits between the brand block and the billed-to/from block.
            if (notBlank(gym.getInvoiceHeader())) {
                Paragraph headerText = new Paragraph(gym.getInvoiceHeader(), fonts.small);
                headerText.setSpacingAfter(8f);
                doc.add(headerText);
            }

            renderParties(doc, invoice, gym, fonts, locale);
            doc.add(new Paragraph("\n"));

            renderLineItems(doc, invoice, fonts, locale, rtl);
            doc.add(new Paragraph("\n"));

            renderTotals(doc, invoice, fonts, locale, rtl);

            if (notBlank(invoice.getNotes()) || notBlank(invoice.getTerms())) {
                doc.add(new Paragraph("\n"));
                renderNotesAndTerms(doc, invoice, fonts, locale);
            }

            // Optional free-text footer configured per-gym. Common uses: bank
            // details, tax disclosures, return policy.
            if (notBlank(gym.getInvoiceFooter())) {
                Paragraph footerText = new Paragraph(gym.getInvoiceFooter(), fonts.small);
                footerText.setAlignment(Element.ALIGN_CENTER);
                footerText.setSpacingBefore(20f);
                doc.add(footerText);
            }

            renderFooter(doc, fonts, locale);

            doc.close();
            return out.toByteArray();
        } catch (DocumentException | IOException e) {
            throw new RuntimeException("Failed to generate invoice PDF", e);
        }
    }

    // ---- header ----------------------------------------------------------

    private void renderHeader(Document doc, Invoice inv, Gym gym, Fonts f, String locale)
            throws DocumentException {
        PdfPTable table = new PdfPTable(2);
        table.setWidthPercentage(100);
        table.setWidths(new float[]{55, 45});
        table.getDefaultCell().setBorder(Rectangle.NO_BORDER);

        // Left: gym brand (logo + name + address)
        PdfPCell left = new PdfPCell();
        left.setBorder(Rectangle.NO_BORDER);
        left.setPadding(0);

        // Logo (if uploaded). Renders above the gym name.
        if (notBlank(gym.getLogoUrl())) {
            try {
                java.nio.file.Path logoPath = resolveLogoPath(gym.getLogoUrl());
                if (logoPath != null && java.nio.file.Files.exists(logoPath)) {
                    com.lowagie.text.Image logo = com.lowagie.text.Image.getInstance(logoPath.toString());
                    // Cap dimensions so a huge upload doesn't blow up the page
                    logo.scaleToFit(140f, 60f);
                    logo.setSpacingAfter(8f);
                    left.addElement(logo);
                }
            } catch (Exception e) {
                log.debug("Could not embed gym logo {}: {}", gym.getLogoUrl(), e.getMessage());
            }
        }

        Paragraph brand = new Paragraph(gym.getName(), f.h1);
        brand.setSpacingAfter(2f);
        left.addElement(brand);

        if (notBlank(gym.getAddress())) {
            left.addElement(new Paragraph(gym.getAddress(), f.small));
        }
        StringBuilder loc = new StringBuilder();
        if (notBlank(gym.getCity())) loc.append(gym.getCity());
        if (notBlank(gym.getCountry())) loc.append(loc.length() > 0 ? ", " : "").append(gym.getCountry());
        if (loc.length() > 0) left.addElement(new Paragraph(loc.toString(), f.small));
        if (notBlank(gym.getPhone())) left.addElement(new Paragraph(gym.getPhone(), f.small));
        if (notBlank(gym.getContactEmail())) left.addElement(new Paragraph(gym.getContactEmail(), f.small));
        if (notBlank(gym.getTaxId())) {
            left.addElement(new Paragraph(
                    InvoiceI18n.get(locale, "tax_id") + ": " + gym.getTaxId(), f.small));
        }

        // Right: INVOICE title + meta
        PdfPCell right = new PdfPCell();
        right.setBorder(Rectangle.NO_BORDER);
        right.setHorizontalAlignment(Element.ALIGN_RIGHT);
        right.setPadding(0);

        Paragraph title = new Paragraph(InvoiceI18n.get(locale, "invoice"), f.title);
        title.setAlignment(Element.ALIGN_RIGHT);
        right.addElement(title);

        Paragraph num = new Paragraph(inv.getInvoiceNumber(), f.h2);
        num.setAlignment(Element.ALIGN_RIGHT);
        right.addElement(num);

        right.addElement(metaLine(InvoiceI18n.get(locale, "issued_on"),
                fmtDate(inv.getIssuedAt()), f, true));
        if (inv.getDueAt() != null) {
            right.addElement(metaLine(InvoiceI18n.get(locale, "due_on"),
                    fmtDate(inv.getDueAt()), f, true));
        }
        right.addElement(metaLine(InvoiceI18n.get(locale, "status"),
                inv.getStatus().name(), f, true));

        table.addCell(left);
        table.addCell(right);
        doc.add(table);

        // Accent bar
        PdfPTable bar = new PdfPTable(1);
        bar.setWidthPercentage(100);
        PdfPCell barCell = new PdfPCell();
        barCell.setFixedHeight(3f);
        barCell.setBackgroundColor(ACCENT);
        barCell.setBorder(Rectangle.NO_BORDER);
        bar.addCell(barCell);
        bar.setSpacingBefore(8f);
        doc.add(bar);
    }

    private Paragraph metaLine(String label, String value, Fonts f, boolean alignRight) {
        Phrase p = new Phrase();
        p.add(new Chunk(label + ": ", f.smallMuted));
        p.add(new Chunk(value, f.small));
        Paragraph para = new Paragraph(p);
        if (alignRight) para.setAlignment(Element.ALIGN_RIGHT);
        return para;
    }

    // ---- parties ---------------------------------------------------------

    private void renderParties(Document doc, Invoice inv, Gym gym, Fonts f, String locale)
            throws DocumentException {
        PdfPTable table = new PdfPTable(2);
        table.setWidthPercentage(100);
        table.setWidths(new float[]{50, 50});
        table.setSpacingBefore(20f);

        // Billed to
        PdfPCell billedTo = new PdfPCell();
        billedTo.setBorder(Rectangle.NO_BORDER);
        billedTo.setPadding(0);
        billedTo.addElement(new Paragraph(InvoiceI18n.get(locale, "billed_to").toUpperCase(), f.label));
        billedTo.addElement(new Paragraph(safe(inv.getBilledToName()), f.body));
        if (notBlank(inv.getBilledToAddress()))
            billedTo.addElement(new Paragraph(inv.getBilledToAddress(), f.small));
        if (notBlank(inv.getBilledToEmail()))
            billedTo.addElement(new Paragraph(inv.getBilledToEmail(), f.small));
        if (notBlank(inv.getBilledToTaxId()))
            billedTo.addElement(new Paragraph(
                    InvoiceI18n.get(locale, "tax_id") + ": " + inv.getBilledToTaxId(), f.small));

        // From (gym - just tax id since the rest is in header)
        PdfPCell from = new PdfPCell();
        from.setBorder(Rectangle.NO_BORDER);
        from.setPadding(0);
        from.setHorizontalAlignment(Element.ALIGN_RIGHT);
        // Empty placeholder for symmetric layout — extension point for tax IDs
        from.addElement(new Paragraph(" ", f.small));

        table.addCell(billedTo);
        table.addCell(from);
        doc.add(table);
    }

    // ---- line items ------------------------------------------------------

    private void renderLineItems(Document doc, Invoice inv, Fonts f, String locale, boolean rtl)
            throws DocumentException {
        PdfPTable table = new PdfPTable(5);
        table.setWidthPercentage(100);
        table.setWidths(new float[]{52, 10, 14, 10, 14});
        table.setSpacingBefore(15f);

        addHeaderCell(table, InvoiceI18n.get(locale, "description"), f, Element.ALIGN_LEFT);
        addHeaderCell(table, InvoiceI18n.get(locale, "qty"), f, Element.ALIGN_RIGHT);
        addHeaderCell(table, InvoiceI18n.get(locale, "unit_price"), f, Element.ALIGN_RIGHT);
        addHeaderCell(table, InvoiceI18n.get(locale, "tax") + " %", f, Element.ALIGN_RIGHT);
        addHeaderCell(table, InvoiceI18n.get(locale, "amount"), f, Element.ALIGN_RIGHT);

        for (InvoiceLineItem li : inv.getLineItems()) {
            addBodyCell(table, li.getDescription(), f, Element.ALIGN_LEFT);
            addBodyCell(table, fmtQty(li.getQuantity()), f, Element.ALIGN_RIGHT);
            addBodyCell(table, fmtMoney(li.getUnitPrice(), inv.getCurrency(), locale), f, Element.ALIGN_RIGHT);
            addBodyCell(table, fmtPercent(li.getTaxRate()), f, Element.ALIGN_RIGHT);
            addBodyCell(table, fmtMoney(li.getLineTotal(), inv.getCurrency(), locale), f, Element.ALIGN_RIGHT);
        }
        doc.add(table);
    }

    private void addHeaderCell(PdfPTable table, String text, Fonts f, int align) {
        PdfPCell c = new PdfPCell(new Phrase(text, f.tableHeader));
        c.setBackgroundColor(HEADER_BG);
        c.setHorizontalAlignment(align);
        c.setPadding(8f);
        c.setBorder(Rectangle.BOTTOM);
        c.setBorderColor(INK);
        c.setBorderWidth(1.5f);
        table.addCell(c);
    }

    private void addBodyCell(PdfPTable table, String text, Fonts f, int align) {
        PdfPCell c = new PdfPCell(new Phrase(text, f.body));
        c.setHorizontalAlignment(align);
        c.setPadding(8f);
        c.setBorder(Rectangle.BOTTOM);
        c.setBorderColor(LINE);
        table.addCell(c);
    }

    // ---- totals ----------------------------------------------------------

    private void renderTotals(Document doc, Invoice inv, Fonts f, String locale, boolean rtl)
            throws DocumentException {
        PdfPTable wrap = new PdfPTable(2);
        wrap.setWidthPercentage(100);
        wrap.setWidths(new float[]{60, 40});
        wrap.getDefaultCell().setBorder(Rectangle.NO_BORDER);

        PdfPCell left = new PdfPCell();
        left.setBorder(Rectangle.NO_BORDER);

        if (inv.getPaymentMethod() != null) {
            Phrase pm = new Phrase();
            pm.add(new Chunk(InvoiceI18n.get(locale, "payment_method") + ": ", f.smallMuted));
            pm.add(new Chunk(inv.getPaymentMethod().name(), f.small));
            Paragraph para = new Paragraph(pm);
            para.setSpacingBefore(4f);
            left.addElement(para);
        }

        PdfPCell right = new PdfPCell();
        right.setBorder(Rectangle.NO_BORDER);
        right.setPadding(0);

        PdfPTable totals = new PdfPTable(2);
        totals.setWidthPercentage(100);
        totals.setWidths(new float[]{55, 45});

        addTotalRow(totals, InvoiceI18n.get(locale, "subtotal"),
                fmtMoney(inv.getSubtotal(), inv.getCurrency(), locale), f, false);
        if (inv.getTax() != null && inv.getTax().signum() > 0) {
            addTotalRow(totals, InvoiceI18n.get(locale, "tax_total"),
                    fmtMoney(inv.getTax(), inv.getCurrency(), locale), f, false);
        }
        if (inv.getDiscount() != null && inv.getDiscount().signum() > 0) {
            addTotalRow(totals, InvoiceI18n.get(locale, "discount"),
                    "-" + fmtMoney(inv.getDiscount(), inv.getCurrency(), locale), f, false);
        }
        addTotalRow(totals, InvoiceI18n.get(locale, "total"),
                fmtMoney(inv.getTotal(), inv.getCurrency(), locale), f, true);

        if (inv.getAmountPaid() != null && inv.getAmountPaid().signum() > 0) {
            addTotalRow(totals, InvoiceI18n.get(locale, "paid"),
                    fmtMoney(inv.getAmountPaid(), inv.getCurrency(), locale), f, false);
            BigDecimal balance = inv.getTotal().subtract(inv.getAmountPaid());
            if (balance.signum() != 0) {
                addTotalRow(totals, InvoiceI18n.get(locale, "balance_due"),
                        fmtMoney(balance, inv.getCurrency(), locale), f, true);
            }
        }
        right.addElement(totals);

        wrap.addCell(left);
        wrap.addCell(right);
        doc.add(wrap);
    }

    private void addTotalRow(PdfPTable table, String label, String value, Fonts f, boolean emphasis) {
        PdfPCell l = new PdfPCell(new Phrase(label, emphasis ? f.h2 : f.body));
        l.setBorder(Rectangle.NO_BORDER);
        l.setHorizontalAlignment(Element.ALIGN_LEFT);
        l.setPadding(6f);
        if (emphasis) l.setBackgroundColor(INK);
        if (emphasis) l.setMinimumHeight(28f);

        PdfPCell v = new PdfPCell(new Phrase(value, emphasis ? f.h2Light : f.body));
        v.setBorder(Rectangle.NO_BORDER);
        v.setHorizontalAlignment(Element.ALIGN_RIGHT);
        v.setPadding(6f);
        if (emphasis) v.setBackgroundColor(INK);

        table.addCell(l);
        table.addCell(v);
    }

    // ---- notes / terms / footer ------------------------------------------

    private void renderNotesAndTerms(Document doc, Invoice inv, Fonts f, String locale)
            throws DocumentException {
        if (notBlank(inv.getNotes())) {
            doc.add(new Paragraph(InvoiceI18n.get(locale, "notes").toUpperCase(), f.label));
            doc.add(new Paragraph(inv.getNotes(), f.small));
            doc.add(new Paragraph("\n"));
        }
        if (notBlank(inv.getTerms())) {
            doc.add(new Paragraph(InvoiceI18n.get(locale, "terms").toUpperCase(), f.label));
            doc.add(new Paragraph(inv.getTerms(), f.small));
        }
    }

    private void renderFooter(Document doc, Fonts f, String locale) throws DocumentException {
        Paragraph p = new Paragraph(InvoiceI18n.get(locale, "thank_you"), f.smallMuted);
        p.setAlignment(Element.ALIGN_CENTER);
        p.setSpacingBefore(30f);
        doc.add(p);
    }

    // ---- formatting ------------------------------------------------------

    private String fmtMoney(BigDecimal amount, String currency, String locale) {
        if (amount == null) amount = BigDecimal.ZERO;
        Locale l = switch (locale) {
            case "fr" -> Locale.FRENCH;
            case "ar" -> new Locale("ar");
            default -> Locale.ENGLISH;
        };
        NumberFormat nf = NumberFormat.getNumberInstance(l);
        nf.setMinimumFractionDigits(2);
        nf.setMaximumFractionDigits(2);
        return nf.format(amount) + " " + currency;
    }

    private String fmtQty(BigDecimal qty) {
        if (qty == null) return "0";
        // Trim trailing zeros for clean display
        String s = qty.stripTrailingZeros().toPlainString();
        return s.contains(".") ? s : s;
    }

    private String fmtPercent(BigDecimal pct) {
        if (pct == null || pct.signum() == 0) return "—";
        return pct.stripTrailingZeros().toPlainString() + "%";
    }

    private String fmtDate(java.time.LocalDate date) {
        return date == null ? "" : date.format(DateTimeFormatter.ISO_DATE);
    }

    private boolean notBlank(String s) { return s != null && !s.isBlank(); }

    /** Resolves a stored logo URL like "/uploads/logo/<uuid>.png" to a disk path
     *  the PDF engine can read. Returns null if the file isn't there or the URL
     *  is invalid (we never want a missing logo to abort PDF generation). */
    private java.nio.file.Path resolveLogoPath(String logoUrl) {
        try {
            return storage.resolveStored(logoUrl);
        } catch (Exception e) {
            return null;
        }
    }
    private String safe(String s) { return s == null ? "" : s; }

    // ---- fonts -----------------------------------------------------------

    private Fonts loadFonts(boolean rtl) throws IOException, DocumentException {
        BaseFont base;
        if (rtl) {
            try {
                var url = getClass().getResource(ARABIC_FONT_PATH);
                if (url == null) {
                    log.warn("Arabic font not found at {} — falling back to Helvetica. " +
                             "Drop NotoSansArabic-Regular.ttf in src/main/resources/fonts/ for proper rendering.",
                             ARABIC_FONT_PATH);
                    base = BaseFont.createFont(BaseFont.HELVETICA, BaseFont.WINANSI, BaseFont.EMBEDDED);
                } else {
                    base = BaseFont.createFont(url.toString(), BaseFont.IDENTITY_H, BaseFont.EMBEDDED);
                }
            } catch (Exception e) {
                log.warn("Failed to load Arabic font, falling back: {}", e.getMessage());
                base = BaseFont.createFont(BaseFont.HELVETICA, BaseFont.WINANSI, BaseFont.EMBEDDED);
            }
        } else {
            base = BaseFont.createFont(BaseFont.HELVETICA, BaseFont.WINANSI, BaseFont.EMBEDDED);
        }
        BaseFont bold = rtl ? base
                : BaseFont.createFont(BaseFont.HELVETICA_BOLD, BaseFont.WINANSI, BaseFont.EMBEDDED);

        return new Fonts(
                new Font(bold, 18, Font.BOLD, INK),       // h1 — gym name
                new Font(bold, 28, Font.BOLD, ACCENT),    // title — INVOICE
                new Font(bold, 14, Font.BOLD, INK),       // h2
                new Font(bold, 14, Font.BOLD, Color.WHITE), // h2Light — totals row
                new Font(base, 10, Font.NORMAL, INK),     // body
                new Font(bold, 9, Font.BOLD, MUTED),      // label
                new Font(bold, 10, Font.BOLD, INK),       // tableHeader
                new Font(base, 9, Font.NORMAL, INK),      // small
                new Font(base, 9, Font.NORMAL, MUTED)     // smallMuted
        );
    }

    private record Fonts(
            Font h1, Font title, Font h2, Font h2Light,
            Font body, Font label, Font tableHeader,
            Font small, Font smallMuted
    ) {}
}
