package com.greenhouse.backend.farm.variety.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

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

  private static Variety variety(String name, String alias, boolean active) {
    return new Variety("V-" + name, "가속", name, alias, null, active, null, null);
  }
}
