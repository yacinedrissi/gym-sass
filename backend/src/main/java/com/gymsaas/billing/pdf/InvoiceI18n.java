package com.gymsaas.billing.pdf;

import java.util.Map;

/**
 * Static translation table for invoice PDF labels.
 * Three languages: en, fr, ar.
 */
public final class InvoiceI18n {
    private InvoiceI18n() {}

    public static final Map<String, Map<String, String>> T = Map.of(
        "en", Map.ofEntries(
            Map.entry("invoice", "INVOICE"),
            Map.entry("invoice_number", "Invoice #"),
            Map.entry("issued_on", "Issued on"),
            Map.entry("due_on", "Due on"),
            Map.entry("billed_to", "Billed to"),
            Map.entry("from", "From"),
            Map.entry("description", "Description"),
            Map.entry("qty", "Qty"),
            Map.entry("unit_price", "Unit price"),
            Map.entry("tax", "Tax"),
            Map.entry("amount", "Amount"),
            Map.entry("subtotal", "Subtotal"),
            Map.entry("discount", "Discount"),
            Map.entry("tax_total", "Tax"),
            Map.entry("total", "Total"),
            Map.entry("paid", "Paid"),
            Map.entry("balance_due", "Balance due"),
            Map.entry("status", "Status"),
            Map.entry("notes", "Notes"),
            Map.entry("terms", "Terms"),
            Map.entry("tax_id", "Tax ID"),
            Map.entry("payment_method", "Payment method"),
            Map.entry("thank_you", "Thank you for your business.")
        ),
        "fr", Map.ofEntries(
            Map.entry("invoice", "FACTURE"),
            Map.entry("invoice_number", "Facture n°"),
            Map.entry("issued_on", "Émise le"),
            Map.entry("due_on", "Échéance"),
            Map.entry("billed_to", "Facturé à"),
            Map.entry("from", "De la part de"),
            Map.entry("description", "Description"),
            Map.entry("qty", "Qté"),
            Map.entry("unit_price", "Prix unitaire"),
            Map.entry("tax", "TVA"),
            Map.entry("amount", "Montant"),
            Map.entry("subtotal", "Sous-total"),
            Map.entry("discount", "Remise"),
            Map.entry("tax_total", "TVA"),
            Map.entry("total", "Total"),
            Map.entry("paid", "Payé"),
            Map.entry("balance_due", "Reste à payer"),
            Map.entry("status", "Statut"),
            Map.entry("notes", "Notes"),
            Map.entry("terms", "Conditions"),
            Map.entry("tax_id", "ICE / N° fiscal"),
            Map.entry("payment_method", "Mode de paiement"),
            Map.entry("thank_you", "Merci de votre confiance.")
        ),
        "ar", Map.ofEntries(
            Map.entry("invoice", "فاتورة"),
            Map.entry("invoice_number", "رقم الفاتورة"),
            Map.entry("issued_on", "تاريخ الإصدار"),
            Map.entry("due_on", "تاريخ الاستحقاق"),
            Map.entry("billed_to", "العميل"),
            Map.entry("from", "المُرسِل"),
            Map.entry("description", "الوصف"),
            Map.entry("qty", "الكمية"),
            Map.entry("unit_price", "سعر الوحدة"),
            Map.entry("tax", "الضريبة"),
            Map.entry("amount", "المبلغ"),
            Map.entry("subtotal", "المجموع الفرعي"),
            Map.entry("discount", "الخصم"),
            Map.entry("tax_total", "الضريبة"),
            Map.entry("total", "المجموع"),
            Map.entry("paid", "المدفوع"),
            Map.entry("balance_due", "الرصيد المستحق"),
            Map.entry("status", "الحالة"),
            Map.entry("notes", "ملاحظات"),
            Map.entry("terms", "الشروط"),
            Map.entry("tax_id", "الرقم الضريبي"),
            Map.entry("payment_method", "طريقة الدفع"),
            Map.entry("thank_you", "شكراً لتعاملكم معنا.")
        )
    );

    public static String get(String locale, String key) {
        var map = T.getOrDefault(locale, T.get("en"));
        return map.getOrDefault(key, key);
    }

    public static boolean isRtl(String locale) {
        return "ar".equalsIgnoreCase(locale);
    }
}
