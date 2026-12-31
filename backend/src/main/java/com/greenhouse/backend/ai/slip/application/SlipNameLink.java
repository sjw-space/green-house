package com.greenhouse.backend.ai.slip.application;

import com.greenhouse.backend.common.search.NameIndex;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Function;

/**
 * Decides which registered entry a written name stands for. An exact registered name or alias links
 * by itself. Without one, only a candidate the model chose while looking at the photo is kept, and
 * the user confirms it.
 *
 * @param linked the entry to fill in, or null
 * @param notes bracketed text beside the name that the entry's own name does not contain
 * @param candidates entries to choose from when nothing is linked
 * @param review why the user should look at the link, or null
 */
record SlipNameLink<T>(
    T linked, List<String> notes, List<NameIndex.Candidate<T>> candidates, Review review) {
  enum Review {
    UNMATCHED,
    /** Linked, but the written text is not a registered name of the entry. */
    DIFFERENT_TEXT,
    /** The written text names another entry than the one the model chose. */
    CONFLICT
  }

  static <T> SlipNameLink<T> of(NameIndex.Match<T> match, T proposed, Function<T, Long> id) {
    T exact = match.exact();
    if (exact != null && (proposed == null || id.apply(exact).equals(id.apply(proposed))))
      return new SlipNameLink<>(exact, match.notes(), List.of(), null);
    if (exact != null)
      return new SlipNameLink<>(
          null,
          List.of(),
          List.of(
              new NameIndex.Candidate<>(exact, NameIndex.Kind.NAME),
              new NameIndex.Candidate<>(proposed, NameIndex.Kind.SIMILAR)),
          Review.CONFLICT);
    if (proposed != null)
      return new SlipNameLink<>(proposed, List.of(), List.of(), Review.DIFFERENT_TEXT);
    return new SlipNameLink<>(null, List.of(), match.candidates(), Review.UNMATCHED);
  }

  /** The memo with the notes that are not in it yet. A bare number is a quantity, not a note. */
  static String memoWithNotes(String memo, List<String> notes) {
    var parts = new ArrayList<String>();
    if (memo != null && !memo.isBlank()) parts.add(memo.strip());
    for (String note : notes)
      if (!note.isBlank()
          && !note.matches("\\d+\\s*(개|분|본|주)?")
          && parts.stream().noneMatch(part -> part.contains(note))) parts.add(note);
    if (parts.isEmpty()) return memo;
    String joined = String.join(", ", parts);
    return joined.length() > 1000 ? memo : joined;
  }
}
