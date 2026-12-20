package com.greenhouse.backend.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

class ConfiguredAccountsTest {

  private static final String HASH = "$2b$04$Pup/1k.AqqM9WihZ9TDdBebuBZM/2T8.OW76qeCe6EAzo8A29KAK.";

  @Test
  void readsOneAccountPerLineOrComma() {
    var accounts =
        ConfiguredAccounts.parse(
            "\n user-a:ADMIN:" + HASH + "\n,user-c : WORKER : " + HASH + ",\n\n");

    assertThat(accounts).extracting(UserDetails::getUsername).containsExactly("user-a", "user-c");
    assertThat(accounts.get(0).getAuthorities())
        .extracting(GrantedAuthority::getAuthority)
        .containsExactly("ROLE_ADMIN");
    assertThat(accounts.get(1).getAuthorities())
        .extracting(GrantedAuthority::getAuthority)
        .containsExactly("ROLE_WORKER");
    assertThat(accounts.get(0).getPassword()).isEqualTo(HASH);
  }

  @Test
  void rejectsInvalidEntriesWithoutEchoingTheHash() {
    assertInvalid("user-a:ADMIN", "1번째 계정", "형식");
    assertInvalid("user-a:ADMIN:" + HASH + ",사용자:ADMIN:" + HASH, "2번째 계정", "사용자 이름");
    assertInvalid("user-a:ADMIN:" + HASH + ",user-a:WORKER:" + HASH, "2번째 계정", "중복");
    assertInvalid("demo:DEMO:" + HASH, "1번째 계정", "ADMIN 또는 WORKER");
    assertInvalid("user-a:ADMIN:plain-password", "1번째 계정", "bcrypt");
    assertThatThrownBy(() -> ConfiguredAccounts.parse(" ,\n"))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("계정이 없습니다");
  }

  private static void assertInvalid(String raw, String position, String reason) {
    assertThatThrownBy(() -> ConfiguredAccounts.parse(raw))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining(position)
        .hasMessageContaining(reason)
        .message()
        .doesNotContain(HASH)
        .doesNotContain("plain-password");
  }
}
