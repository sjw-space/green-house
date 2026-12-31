package com.greenhouse.backend.farm.variety.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.greenhouse.backend.farm.api.variety.VarietyKind;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class VarietyTest {

  @Test
  void keepsTheNamesOfAMergedVarietyAsAliasesOnce() {
    var kept = variety("저녁놀", "옛저녁놀", true);

    kept.absorbNames(variety("노을빛", "옛 저녁놀, 저녁 놀, 노을", true));

    assertThat(kept.getAlias()).isEqualTo("옛저녁놀, 노을빛, 노을");
  }

  @Test
  void theSameNameInAnotherGenusAddsNoAlias() {
    var kept = variety("저녁놀", null, true);
    kept.absorbNames(variety("저녁놀", null, true));
    assertThat(kept.getAlias()).isNull();
  }

  @Test
  void refusesAliasesThatDoNotFit() {
    var kept = variety("저녁놀", "가".repeat(Variety.ALIAS_MAX_LENGTH), true);
    assertThatThrownBy(() -> kept.absorbNames(variety("노을빛", null, true)))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void anInactiveVarietyOnlyAbsorbsAnInactiveOne() {
    var active = variety("저녁놀", null, true);
    var inactive = variety("노을빛", null, false);
    assertThat(inactive.canAbsorb(active)).isFalse();
    assertThat(active.canAbsorb(inactive)).isTrue();
    assertThat(inactive.canAbsorb(variety("노을", null, false))).isTrue();
  }

  @Test
  void aNumberedVarietyKeepsItsNumberAsAnAliasOnceItGetsAName() {
    var variety = Variety.unnamed("V-1", "가속", 2, "노란 꽃", null, null, null, null);
    assertThat(variety.getName()).isEqualTo("무명-2");

    variety.update("나속", "무명-2", "노란 꽃", null, null, null, null);
    assertThat(variety.getKind()).isEqualTo(VarietyKind.UNNAMED);
    assertThat(variety.getAlias()).isEqualTo("노란 꽃");

    variety.update("나속", "분홍나래", "노란 꽃", null, null, null, null);
    assertThat(variety.getKind()).isEqualTo(VarietyKind.NAMED);
    assertThat(variety.getAlias()).isEqualTo("노란 꽃, 무명-2");
  }

  @ParameterizedTest
  @ValueSource(strings = {"무명", "무 명", "무명-3", "혼합", "가속", "가 속"})
  void namesOfNoSingleCultivarAreReserved(String name) {
    assertThatThrownBy(() -> Variety.requireCultivarName("가속", name))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @ParameterizedTest
  @ValueSource(strings = {"무명꽃", "혼합꽃", "나속", "무명-가"})
  void otherNamesAreNotReserved(String name) {
    assertThatCode(() -> Variety.requireCultivarName("가속", name)).doesNotThrowAnyException();
  }

  @Test
  void slipOnlyEntriesAreNoCultivars() {
    assertThat(Variety.slipOnly("V-1", "가속", VarietyKind.SLIP_GENUS).getName()).isEqualTo("가속");
    var mixed = Variety.slipOnly("V-2", "가속", VarietyKind.SLIP_MIXED);
    assertThat(mixed.getName()).isEqualTo("혼합");
    assertThatThrownBy(mixed::requireCultivar).isInstanceOf(IllegalArgumentException.class);
    assertThatCode(variety("저녁놀", null, true)::requireCultivar).doesNotThrowAnyException();
  }

  private static Variety variety(String name, String alias, boolean active) {
    return new Variety("V-" + name, "가속", name, alias, null, active, null, null);
  }
}
