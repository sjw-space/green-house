package com.greenhouse.backend.notification.integration;

import com.greenhouse.backend.common.application.SignInDirectory;
import com.greenhouse.backend.notification.application.port.out.AccountDirectory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;

/** Reads the users the authentication module signs in (accounts, or profiles when configured). */
@Component
public class SecurityAccountDirectory implements AccountDirectory {

  private final ObjectProvider<SignInDirectory> users;

  public SecurityAccountDirectory(ObjectProvider<SignInDirectory> users) {
    this.users = users;
  }

  @Override
  public boolean holds(String username, String role) {
    var directory = users.getIfAvailable();
    return directory == null || directory.holds(username, role);
  }
}
