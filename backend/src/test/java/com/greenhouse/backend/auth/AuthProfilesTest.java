package com.greenhouse.backend.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class AuthProfilesTest {

  @Test
  void parsesProfilesFromLinesAndCommas() {
    assertThat(AuthProfiles.parse(" user-a: 사용자 A ,\nuser-b:사용자 B\n\n"))
        .containsExactly(new AuthProfile("user-a", "사용자 A"), new AuthProfile("user-b", "사용자 B"));
  }

  @Test
  void blankMeansNoProfiles() {
    assertThat(AuthProfiles.parse(null)).isEmpty();
    assertThat(AuthProfiles.parse("  ")).isEmpty();
  }

  @Test
  void rejectsInvalidEntriesByPosition() {
    assertThatThrownBy(() -> AuthProfiles.parse("user-a:A,user-b"))
        .hasMessage("AUTH_PROFILES 2번째 프로필: id:표시 이름 형식이 아닙니다.");
    assertThatThrownBy(() -> AuthProfiles.parse("User:A"))
        .hasMessageStartingWith("AUTH_PROFILES 1번째 프로필: id는");
    assertThatThrownBy(() -> AuthProfiles.parse("user-a:"))
        .hasMessage("AUTH_PROFILES 1번째 프로필: 표시 이름은 1~20자여야 합니다.");
    assertThatThrownBy(() -> AuthProfiles.parse("user-a:A,user-a:B"))
        .hasMessage("AUTH_PROFILES 2번째 프로필: id가 중복됩니다: user-a.");
  }
}
