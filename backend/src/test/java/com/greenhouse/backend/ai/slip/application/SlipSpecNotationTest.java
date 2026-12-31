package com.greenhouse.backend.ai.slip.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class SlipSpecNotationTest {
  @ParameterizedTest
  @CsvSource({
    "2대이상, 2대~",
    "2대 이상, 2대~",
    "3송이상, 3송이~",
    "4-, 4~",
    "2대-, 2대~",
    "4~, 4~",
    "2-3, 2~3",
    "2-3대, 2~3대",
    "2대~3대, 2~3대",
    "9-10송, 9~10송이",
    "2송, 2송이",
    "2 대, 2대",
    "2벌브, 2벌브",
    "3벌브 이상, 3벌브~",
    "大, 대",
    "中, 중",
    "小, 소",
    "(중), 중",
    "3대(小), 소 3",
    "大5대, 대 5",
    "대5, 대 5",
    "소 4, 소 4",
    // the ending after a pot size stays as written
    "대 6-, 대 6-",
    "'6 \"', '6\"'",
    "'2.5\"', '2.5\"'",
    // a grade written beside the pot size is what the row is sold by
    "'6\" 중', 중",
    "'상 6\"', 상",
  })
  void unifiesNotationsWithTheSameMeaning(String written, String expected) {
    assertThat(SlipSpecNotation.of(written))
        .isEqualTo(new SlipSpecNotation(expected, List.of()))
        .extracting(once -> SlipSpecNotation.of(once.spec()).spec())
        .isEqualTo(expected);
  }

  @ParameterizedTest
  @ValueSource(strings = {"-", "–", "--", " - "})
  void aLineInTheGradeCellMeansNoGrade(String written) {
    assertThat(SlipSpecNotation.of(written)).isEqualTo(new SlipSpecNotation(null, List.of()));
  }

  @ParameterizedTest
  @CsvSource({
    "실생, , 실생",
    "(실생), , 실생",
    "(무늬), , 무늬",
    "중투, , 중투",
    "노랑끈, , 노랑끈",
    "중(노랑끈), 중, 노랑끈",
    "2대이상(진핑크), 2대~, 진핑크",
  })
  void movesTraitsToTheMemo(String written, String spec, String note) {
    assertThat(SlipSpecNotation.of(written)).isEqualTo(new SlipSpecNotation(spec, List.of(note)));
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "1대",
        "2",
        "특상",
        "상-",
        "10개",
        "2판",
        "3-2",
        "2대~3송이",
        "0대",
        "외대",
        "4(2개) 3대(4개)",
        "중(3개)",
        "알 수 없음(메모)",
        "()",
        "〃"
      })
  void leavesEverythingElseAsWritten(String written) {
    assertThat(SlipSpecNotation.of(written)).isEqualTo(new SlipSpecNotation(written, List.of()));
  }

  @Test
  void joinsAPotSizeWrittenBesideTheVarietyName() {
    assertThat(SlipSpecNotation.withPot("小", "4대")).isEqualTo("소 4");
    assertThat(SlipSpecNotation.withPot("대", "2")).isEqualTo("대 2");
    assertThat(SlipSpecNotation.withPot("소", null)).isEqualTo("소");
    assertThat(SlipSpecNotation.withPot("小", "중")).isNull();
    assertThat(SlipSpecNotation.withPot("실생", "4대")).isNull();
  }
}
