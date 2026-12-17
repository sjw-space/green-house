package com.greenhouse.backend.sales.auction.domain;

/** A fax sender number kept as digits only, as the fax collector and OCR results report it. */
public final class FaxSenderNumber {
  private FaxSenderNumber() {}

  /**
   * Digits of {@code value} with a Korean country code written as the domestic leading zero, or
   * null when it does not look like a phone number. Matches the fax collector's normalization.
   */
  public static String normalize(String value) {
    if (value == null) return null;
    String trimmed = value.trim();
    String digits = trimmed.replaceAll("[^0-9]", "");
    if (trimmed.startsWith("+82") || trimmed.startsWith("0082")) {
      digits = "0" + digits.replaceFirst("^(00)?82", "").replaceFirst("^0", "");
    }
    return digits.length() >= 7 && digits.length() <= 20 ? digits : null;
  }
}
