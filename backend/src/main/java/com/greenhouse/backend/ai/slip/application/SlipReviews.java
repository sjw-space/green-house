package com.greenhouse.backend.ai.slip.application;

import com.greenhouse.backend.ai.slip.application.SlipFieldReview.Cause;
import com.greenhouse.backend.ai.slip.application.SlipFieldReview.Field;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Review marks of one slip, at most one per field. */
final class SlipReviews {
  private final Map<String, SlipFieldReview> marks = new LinkedHashMap<>();

  void add(Field field, Integer itemIndex, Cause cause, String reason) {
    marks.merge(
        key(field, itemIndex),
        new SlipFieldReview(field, itemIndex, reason, cause),
        (previous, added) -> {
          var stronger =
              previous.cause().compareTo(added.cause()) > 0 ? previous.cause() : added.cause();
          String combined =
              previous.reason().contains(added.reason())
                  ? previous.reason()
                  : added.reason() + " · " + previous.reason();
          return new SlipFieldReview(
              field, itemIndex, combined.substring(0, Math.min(200, combined.length())), stronger);
        });
  }

  boolean has(Field field, Integer itemIndex) {
    return marks.containsKey(key(field, itemIndex));
  }

  void remove(Field field, Integer itemIndex) {
    marks.remove(key(field, itemIndex));
  }

  List<SlipFieldReview> list() {
    return List.copyOf(marks.values());
  }

  private static String key(Field field, Integer itemIndex) {
    return field.name() + ":" + itemIndex;
  }
}
