package com.greenhouse.backend.notification.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.json.JsonMapper;
import com.greenhouse.backend.notification.application.PushProperties;
import com.greenhouse.backend.notification.application.port.out.PushGateway.PushOptions;
import com.greenhouse.backend.notification.application.port.out.PushGateway.PushResult.Outcome;
import com.greenhouse.backend.notification.application.port.out.PushGateway.PushTarget;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.Signature;
import java.security.interfaces.ECPublicKey;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

class WebPushGatewayTest {

  // RFC 8291 Appendix A. The application server pair doubles as the VAPID test key.
  static final String SERVER_PRIVATE = "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw";
  static final String SERVER_PUBLIC =
      "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8";
  static final String UA_PRIVATE = "q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94";
  static final String UA_PUBLIC =
      "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4";
  static final String AUTH = "BTBZMqHH6r4Tts7J_aSIgg";

  private static final Instant NOW = Instant.parse("2026-12-20T03:00:00Z");
  private HttpServer server;

  @AfterEach
  void stopServer() {
    if (server != null) server.stop(0);
  }

  @Test
  void encryptsTheRfc8291Example() throws Exception {
    var serverKeys =
        new KeyPair(
            WebPushGateway.Ec.publicKey(WebPushGateway.decode(SERVER_PUBLIC)),
            WebPushGateway.Ec.privateKey(WebPushGateway.decode(SERVER_PRIVATE)));

    byte[] body =
        WebPushGateway.Encryption.encrypt(
            "When I grow up, I want to be a watermelon".getBytes(StandardCharsets.UTF_8),
            WebPushGateway.decode(UA_PUBLIC),
            WebPushGateway.decode(AUTH),
            serverKeys,
            WebPushGateway.decode("DGv6ra1nlYgDCS1FRnbzlw"));

    assertThat(WebPushGateway.encode(body))
        .isEqualTo(
            "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
  }

  @Test
  void rejectsVapidKeysThatAreNotAPair() {
    assertThatThrownBy(() -> gateway(UA_PRIVATE))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("VAPID");
  }

  @Test
  void postsAnEncryptedMessageWithAVapidToken() throws Exception {
    var requests = new ConcurrentHashMap<String, Object>();
    start(
        201,
        exchange -> {
          requests.put("headers", exchange.getRequestHeaders());
          requests.put("body", exchange.getRequestBody().readAllBytes());
        });
    String endpoint = "http://127.0.0.1:" + server.getAddress().getPort() + "/push/abc";

    var result =
        gateway(SERVER_PRIVATE)
            .send(
                new PushTarget(endpoint, UA_PUBLIC, AUTH),
                "{\"kind\":\"test\"}".getBytes(StandardCharsets.UTF_8),
                new PushOptions(Duration.ofDays(1), "high", "n42"));

    assertThat(result.outcome()).isEqualTo(Outcome.DELIVERED);
    @SuppressWarnings("unchecked")
    var headers = (Map<String, List<String>>) requests.get("headers");
    assertThat(headers.get("Ttl")).containsExactly("86400");
    assertThat(headers.get("Urgency")).containsExactly("high");
    assertThat(headers.get("Topic")).containsExactly("n42");
    assertThat(headers.get("Content-encoding")).containsExactly("aes128gcm");
    assertVapid(
        headers.get("Authorization").getFirst(),
        "http://127.0.0.1:" + server.getAddress().getPort());
    assertThat(new String(decrypt((byte[]) requests.get("body")), StandardCharsets.UTF_8))
        .isEqualTo("{\"kind\":\"test\"}");
  }

  @Test
  void classifiesThePushServiceAnswer() throws Exception {
    assertThat(WebPushGateway.classify(201, "").outcome()).isEqualTo(Outcome.DELIVERED);
    assertThat(WebPushGateway.classify(404, "").outcome()).isEqualTo(Outcome.GONE);
    assertThat(WebPushGateway.classify(410, "expired").outcome()).isEqualTo(Outcome.GONE);
    assertThat(WebPushGateway.classify(429, "").outcome()).isEqualTo(Outcome.RETRY);
    assertThat(WebPushGateway.classify(503, "").outcome()).isEqualTo(Outcome.RETRY);
    assertThat(WebPushGateway.classify(403, "bad jwt").outcome()).isEqualTo(Outcome.REJECTED);
    assertThat(WebPushGateway.classify(403, "x".repeat(500)).detail()).hasSizeLessThan(140);

    start(201, exchange -> {});
    int port = server.getAddress().getPort();
    server.stop(0);
    server = null;
    var refused =
        gateway(SERVER_PRIVATE)
            .send(
                new PushTarget("http://127.0.0.1:" + port + "/gone", UA_PUBLIC, AUTH),
                new byte[] {1},
                new PushOptions(Duration.ofMinutes(1), "normal", "t"));
    assertThat(refused.outcome()).isEqualTo(Outcome.RETRY);

    var badKeys =
        gateway(SERVER_PRIVATE)
            .send(
                new PushTarget("http://127.0.0.1:1/x", AUTH, AUTH),
                new byte[] {1},
                new PushOptions(Duration.ofMinutes(1), "normal", "t"));
    assertThat(badKeys.outcome()).isEqualTo(Outcome.REJECTED);
  }

  @Test
  void audienceIsTheEndpointOrigin() {
    assertThat(WebPushGateway.audience(URI.create("https://fcm.googleapis.com/fcm/send/x")))
        .isEqualTo("https://fcm.googleapis.com");
    assertThat(WebPushGateway.audience(URI.create("https://push.example:8443/a/b")))
        .isEqualTo("https://push.example:8443");
  }

  private static WebPushGateway gateway(String privateKey) {
    var properties =
        new PushProperties(
            SERVER_PUBLIC, privateKey, "mailto:ops@example.invalid", null, null, null);
    return new WebPushGateway(properties, Clock.fixed(NOW, ZoneOffset.UTC));
  }

  private void start(int status, Handler handler) throws Exception {
    server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    server.createContext(
        "/",
        exchange -> {
          handler.handle(exchange);
          exchange.sendResponseHeaders(status, -1);
          exchange.close();
        });
    server.start();
  }

  private static void assertVapid(String authorization, String audience) throws Exception {
    assertThat(authorization).startsWith("vapid t=").endsWith(", k=" + SERVER_PUBLIC);
    String token = authorization.substring("vapid t=".length(), authorization.indexOf(", k="));
    String[] parts = token.split("\\.");
    var verifier = Signature.getInstance("SHA256withECDSAinP1363Format");
    verifier.initVerify(WebPushGateway.Ec.publicKey(WebPushGateway.decode(SERVER_PUBLIC)));
    verifier.update((parts[0] + "." + parts[1]).getBytes(StandardCharsets.US_ASCII));
    assertThat(verifier.verify(WebPushGateway.decode(parts[2]))).isTrue();
    var claims = JsonMapper.builder().build().readTree(WebPushGateway.decode(parts[1]));
    assertThat(claims.get("aud").asText()).isEqualTo(audience);
    assertThat(claims.get("sub").asText()).isEqualTo("mailto:ops@example.invalid");
    assertThat(claims.get("exp").asLong())
        .isEqualTo(NOW.plus(Duration.ofHours(12)).getEpochSecond());
  }

  /** The browser side of RFC 8291, to check what the gateway sent. */
  private static byte[] decrypt(byte[] body) throws Exception {
    var buffer = ByteBuffer.wrap(body);
    byte[] salt = new byte[16];
    buffer.get(salt);
    buffer.getInt();
    byte[] serverPublic = new byte[buffer.get()];
    buffer.get(serverPublic);
    byte[] ciphertext = new byte[buffer.remaining()];
    buffer.get(ciphertext);

    var agreement = KeyAgreement.getInstance("ECDH");
    agreement.init(WebPushGateway.Ec.privateKey(WebPushGateway.decode(UA_PRIVATE)));
    agreement.doPhase((ECPublicKey) WebPushGateway.Ec.publicKey(serverPublic), true);
    byte[] userAgentPublic = WebPushGateway.decode(UA_PUBLIC);
    byte[] ikm =
        hmac(
            hmac(WebPushGateway.decode(AUTH), agreement.generateSecret()),
            WebPushGateway.concat(
                "WebPush: info\0".getBytes(StandardCharsets.US_ASCII),
                userAgentPublic,
                serverPublic,
                new byte[] {1}));
    byte[] prk = hmac(salt, ikm);
    byte[] cek =
        Arrays.copyOf(
            hmac(prk, "Content-Encoding: aes128gcm\0\1".getBytes(StandardCharsets.US_ASCII)), 16);
    byte[] nonce =
        Arrays.copyOf(
            hmac(prk, "Content-Encoding: nonce\0\1".getBytes(StandardCharsets.US_ASCII)), 12);
    var cipher = Cipher.getInstance("AES/GCM/NoPadding");
    cipher.init(
        Cipher.DECRYPT_MODE, new SecretKeySpec(cek, "AES"), new GCMParameterSpec(128, nonce));
    byte[] record = cipher.doFinal(ciphertext);
    assertThat(record[record.length - 1]).isEqualTo((byte) 2);
    return Arrays.copyOf(record, record.length - 1);
  }

  private static byte[] hmac(byte[] key, byte[] message) throws Exception {
    var mac = Mac.getInstance("HmacSHA256");
    mac.init(new SecretKeySpec(key, "HmacSHA256"));
    return mac.doFinal(message);
  }

  @FunctionalInterface
  private interface Handler {
    void handle(HttpExchange exchange) throws IOException;
  }
}
