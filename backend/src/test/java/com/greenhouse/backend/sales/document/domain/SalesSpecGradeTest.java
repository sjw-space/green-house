package com.greenhouse.backend.sales.document.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.greenhouse.backend.sales.api.document.SalesSpecGrade;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class SalesSpecGradeTest {

  @ParameterizedTest
  @CsvSource(
      delimiter = '|',
      nullValues = "NULL",
      value = {
        "카틀레야|2|2송이",
        "카틀레야|2송이|2송이",
        "카틀레야|2대|2대",
        "카틀레야|2~3송이|2~3송이",
        "카틀레야|2-3|2~3송이",
        "카틀레야|2-10|2~10송이",
        "카틀레야|3~|3송이 이상",
        "카틀레야|3송이~|3송이 이상",
        "카틀레야|3송이 이상|3송이 이상",
        "카틀레야|2대이상|2대 이상",
        "카틀레야|2대~|2대 이상",
        "카틀레야|대|대",
        "카틀레야|(실생)|(실생)",
        "덴드로비움|2|2대",
        "덴드로비움|2-3|2~3대",
        "덴드로비움|4-|4대-",
        "덴드로비움|6\"|6\"",
        "온시디움|2~3대|2~3대",
        "온시디움|1대|1대",
        "온시디움|상-|상-",
        "온시디움|보|보",
        "동양심비|1대~|1대 이상",
        "긴기아남|소|소",
        "긴기아남|복륜|복륜",
        "NULL|3|3대",
        "' 상 '|' 상 '|상"
      })
  void normalizesSpec(String genus, String raw, String expected) {
    assertThat(SalesSpecGrade.of(genus, raw).label()).isEqualTo(expected);
  }

  @Test
  void blankAndDashAreUnspecified() {
    Stream.of(null, "", "  ", "-", " - ")
        .forEach(
            raw -> {
              SalesSpecGrade grade = SalesSpecGrade.of("카틀레야", raw);
              assertThat(grade).isEqualTo(SalesSpecGrade.UNSPECIFIED);
              assertThat(grade.label()).isNull();
              assertThat(grade.specified()).isFalse();
            });
  }

  @Test
  void sameNormalizedSpecIsEqual() {
    assertThat(SalesSpecGrade.of("카틀레야", "2")).isEqualTo(SalesSpecGrade.of("카틀레야", "2송이"));
    assertThat(SalesSpecGrade.of("덴드로비움", "2")).isEqualTo(SalesSpecGrade.of("온시디움", "2대"));
    assertThat(SalesSpecGrade.of("카틀레야", "2")).isNotEqualTo(SalesSpecGrade.of("카틀레야", "2대"));
  }

  @Test
  void sortsNumbersThenLettersThenSizesThenOthersThenUnspecified() {
    List<SalesSpecGrade> sorted =
        Stream.of(
                "-", "복륜", "소", "보", "하", "중", "상", "대", "6\"", "3", "2 이상", "2~3", "2-", "2", "1")
            .map(raw -> SalesSpecGrade.of("덴드로비움", raw))
            .sorted()
            .toList();

    assertThat(sorted)
        .extracting(SalesSpecGrade::label)
        .containsExactly(
            "1대", "2대-", "2대", "2~3대", "2대 이상", "3대", "6\"", "대", "상", "중", "하", "보", "소", "복륜",
            null);
  }

  @Test
  void sortsBloomsBeforeStemsForCattleya() {
    List<String> sorted =
        Stream.of("1대", "2", "1")
            .map(raw -> SalesSpecGrade.of("카틀레야", raw))
            .sorted()
            .map(SalesSpecGrade::label)
            .toList();

    assertThat(sorted).containsExactly("1송이", "2송이", "1대");
  }
}
