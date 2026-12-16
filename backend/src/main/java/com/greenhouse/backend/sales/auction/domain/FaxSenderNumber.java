package com.greenhouse.backend.sales.auction.domain;

/** A fax sender number kept as digits only, as the fax collector and OCR results report it. */
public final class FaxSenderNumber {
  private FaxSenderNumber() {}

  /** Digits of {@code value}, or null when it does not look like a phone number. */
  public static String normalize(String value) {
    if (value == null) return null;
    String digits = value.replaceAll("[^0-9]", "");
    return digits.length() >= 7 && digits.length() <= 20 ? digits : null;
  }
}
