package com.greenhouse.backend.notification.integration;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;

class SecurityAccountDirectoryTest {

  @Test
  void checksTheAccountAndItsRole() {
    var users =
        new InMemoryUserDetailsManager(
            User.withUsername("user-a").password("{noop}x").roles("ADMIN").build());
    var factory = new StaticListableBeanFactory();
    factory.addBean("users", users);
    var directory = new SecurityAccountDirectory(factory.getBeanProvider(UserDetailsService.class));

    assertThat(directory.holds("user-a", "ADMIN")).isTrue();
    assertThat(directory.holds("user-a", "WORKER")).isFalse();
    assertThat(directory.holds("user-b", "ADMIN")).isFalse();
  }

  @Test
  void allowsEveryoneWithoutAnAccountList() {
    var directory =
        new SecurityAccountDirectory(
            new StaticListableBeanFactory().getBeanProvider(UserDetailsService.class));
    assertThat(directory.holds("anyone", "ADMIN")).isTrue();
  }
}
