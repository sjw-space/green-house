package com.greenhouse.backend.auth;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.auth")
public record AuthProperties(
    boolean enabled,
    Duration sessionTimeout,
    /** Sends the session cookie over HTTPS only. Off for local and LAN development over HTTP. */
    boolean secureCookie,
    String adminUsername,
    String adminPassword,
    String workerUsername,
    String workerPassword,
    /**
     * Profiles chosen after signing in, {@code id:display name} per line or comma. Blank keeps the
     * signed-in account as the user.
     */
    String profiles) {}
