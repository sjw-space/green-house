package com.greenhouse.backend.notification.integration;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.greenhouse.backend.notification.application.PushProperties;
import com.greenhouse.backend.notification.application.port.out.PushGateway;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigInteger;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.AlgorithmParameters;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.security.SecureRandom;
import java.security.Signature;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.ECParameterSpec;
import java.security.spec.ECPoint;
import java.security.spec.ECPrivateKeySpec;
import java.security.spec.ECPublicKeySpec;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Component;

/**
 * Web Push over HTTP: message encryption ({@code aes128gcm}, RFC 8291) and VAPID authentication
 * (RFC 8292) with the JDK's own crypto, so no third-party push library is needed.
 */
@Component
public class WebPushGateway implements PushGateway {

  private static final Duration TIMEOUT = Duration.ofSeconds(10);
  private static final int DETAIL_LIMIT = 120;

  private final HttpClient client =
      HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
  private final SecureRandom random = new SecureRandom();
  private final Vapid vapid;
  private final Clock clock;

  public WebPushGateway(PushProperties properties, Clock clock) {
    this.clock = clock;
    this.vapid =
        properties.enabled()
            ? new Vapid(
                properties.vapidPublicKey(),
                properties.vapidPrivateKey(),
                properties.vapidSubject())
            : null;
  }

  @Override
  public PushResult send(PushTarget target, byte[] payload, PushOptions options) {
    if (vapid == null) throw new IllegalStateException("Web Push is not configured");
    URI endpoint = URI.create(target.endpoint());
    byte[] body;
    try {
      body =
          Encryption.encrypt(
              payload,
              decode(target.p256dh()),
              decode(target.auth()),
              Ec.generate(random),
              randomBytes(16));
    } catch (GeneralSecurityException | IllegalArgumentException exception) {
      return new PushResult(PushResult.Outcome.REJECTED, "invalid subscription keys");
    }
    var request =
        HttpRequest.newBuilder(endpoint)
            .timeout(TIMEOUT)
            .header("TTL", Long.toString(options.ttl().toSeconds()))
            .header("Urgency", options.urgency())
            .header("Topic", options.topic())
            .header("Content-Encoding", "aes128gcm")
            .header("Content-Type", "application/octet-stream")
            .header("Authorization", vapid.authorization(audience(endpoint), clock.instant()))
            .POST(HttpRequest.BodyPublishers.ofByteArray(body))
            .build();
    try {
      var response = client.send(request, HttpResponse.BodyHandlers.ofString());
      return classify(response.statusCode(), response.body());
    } catch (IOException exception) {
      return new PushResult(PushResult.Outcome.RETRY, exception.getClass().getSimpleName());
    } catch (InterruptedException exception) {
      Thread.currentThread().interrupt();
      return new PushResult(PushResult.Outcome.RETRY, "interrupted");
    }
  }

  static PushResult classify(int status, String body) {
    String detail = "HTTP " + status;
    if (body != null && !body.isBlank())
      detail += " " + body.strip().substring(0, Math.min(DETAIL_LIMIT, body.strip().length()));
    if (status >= 200 && status < 300) return new PushResult(PushResult.Outcome.DELIVERED, detail);
    if (status == 404 || status == 410) return new PushResult(PushResult.Outcome.GONE, detail);
    if (status == 429 || status >= 500) return new PushResult(PushResult.Outcome.RETRY, detail);
    return new PushResult(PushResult.Outcome.REJECTED, detail);
  }

  /** The push service origin the VAPID token is for. */
  static String audience(URI endpoint) {
    return endpoint.getScheme()
        + "://"
        + endpoint.getHost()
        + (endpoint.getPort() == -1 ? "" : ":" + endpoint.getPort());
  }

  private byte[] randomBytes(int length) {
    byte[] bytes = new byte[length];
    random.nextBytes(bytes);
    return bytes;
  }

  static byte[] decode(String base64Url) {
    return Base64.getUrlDecoder().decode(base64Url.strip());
  }

  static String encode(byte[] bytes) {
    return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
  }

  /** Message encryption for one push: RFC 8291 with a single {@code aes128gcm} record. */
  static final class Encryption {

    private static final int RECORD_SIZE = 4096;

    private Encryption() {}

    static byte[] encrypt(
        byte[] plaintext,
        byte[] userAgentPublic,
        byte[] authSecret,
        KeyPair serverKeys,
        byte[] salt)
        throws GeneralSecurityException {
      if (userAgentPublic.length != 65 || userAgentPublic[0] != 0x04 || authSecret.length != 16)
        throw new GeneralSecurityException("invalid subscription keys");
      // One record holds the whole message; payloads stay far below the push services' 4 KB.
      if (plaintext.length > RECORD_SIZE - 17 - 86)
        throw new IllegalArgumentException("push payload too large");
      byte[] serverPublic = Ec.encode((ECPublicKey) serverKeys.getPublic());
      var agreement = KeyAgreement.getInstance("ECDH");
      agreement.init(serverKeys.getPrivate());
      agreement.doPhase(Ec.publicKey(userAgentPublic), true);
      byte[] sharedSecret = agreement.generateSecret();

      byte[] prkKey = hmac(authSecret, sharedSecret);
      byte[] keyInfo =
          concat(
              "WebPush: info".getBytes(StandardCharsets.US_ASCII),
              new byte[] {0},
              userAgentPublic,
              serverPublic,
              new byte[] {1});
      byte[] ikm = hmac(prkKey, keyInfo);
      byte[] prk = hmac(salt, ikm);
      byte[] cek = Arrays.copyOf(hmac(prk, info("Content-Encoding: aes128gcm")), 16);
      byte[] nonce = Arrays.copyOf(hmac(prk, info("Content-Encoding: nonce")), 12);

      var cipher = Cipher.getInstance("AES/GCM/NoPadding");
      cipher.init(
          Cipher.ENCRYPT_MODE, new SecretKeySpec(cek, "AES"), new GCMParameterSpec(128, nonce));
      // 0x02 marks the last (and only) record, without padding.
      byte[] ciphertext = cipher.doFinal(concat(plaintext, new byte[] {2}));

      var header = ByteBuffer.allocate(16 + 4 + 1 + serverPublic.length);
      header.put(salt).putInt(RECORD_SIZE).put((byte) serverPublic.length).put(serverPublic);
      return concat(header.array(), ciphertext);
    }

    private static byte[] info(String label) {
      return concat(label.getBytes(StandardCharsets.US_ASCII), new byte[] {0, 1});
    }

    private static byte[] hmac(byte[] key, byte[] message) throws GeneralSecurityException {
      var mac = Mac.getInstance("HmacSHA256");
      mac.init(new SecretKeySpec(key, "HmacSHA256"));
      return mac.doFinal(message);
    }
  }

  /** VAPID: a short-lived ES256 JWT for the push service origin, signed with the server key. */
  static final class Vapid {

    private static final Duration TOKEN_LIFETIME = Duration.ofHours(12);
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String HEADER =
        encode("{\"typ\":\"JWT\",\"alg\":\"ES256\"}".getBytes(StandardCharsets.UTF_8));

    private final String publicKey;
    private final PrivateKey privateKey;
    private final String subject;

    Vapid(String publicKey, String privateKey, String subject) {
      this.publicKey = publicKey;
      this.subject = subject;
      try {
        var publicEc = Ec.publicKey(decode(publicKey));
        this.privateKey = Ec.privateKey(decode(privateKey));
        // Fail at startup, not at the first push, when the two keys are not a pair.
        byte[] probe = "vapid".getBytes(StandardCharsets.US_ASCII);
        var verifier = Signature.getInstance("SHA256withECDSAinP1363Format");
        verifier.initVerify(publicEc);
        verifier.update(probe);
        if (!verifier.verify(sign(probe)))
          throw new IllegalStateException("VAPID public and private keys are not a pair");
      } catch (GeneralSecurityException | IllegalArgumentException exception) {
        throw new IllegalStateException("VAPID keys are invalid", exception);
      }
    }

    String authorization(String audience, Instant now) {
      var claims = new LinkedHashMap<String, Object>();
      claims.put("aud", audience);
      claims.put("exp", now.plus(TOKEN_LIFETIME).getEpochSecond());
      claims.put("sub", subject);
      String signingInput = HEADER + "." + encode(json(claims));
      try {
        String signature = encode(sign(signingInput.getBytes(StandardCharsets.US_ASCII)));
        return "vapid t=" + signingInput + "." + signature + ", k=" + publicKey;
      } catch (GeneralSecurityException exception) {
        throw new IllegalStateException("VAPID token could not be signed", exception);
      }
    }

    private byte[] sign(byte[] message) throws GeneralSecurityException {
      var signer = Signature.getInstance("SHA256withECDSAinP1363Format");
      signer.initSign(privateKey);
      signer.update(message);
      return signer.sign();
    }

    private static byte[] json(Map<String, Object> claims) {
      try {
        return JSON.writeValueAsBytes(claims);
      } catch (JsonProcessingException exception) {
        throw new IllegalStateException(exception);
      }
    }
  }

  /** P-256 keys in the uncompressed point and raw scalar forms Web Push uses. */
  static final class Ec {

    private static final ECParameterSpec P256 = p256();

    private Ec() {}

    static KeyPair generate(SecureRandom random) throws GeneralSecurityException {
      var generator = KeyPairGenerator.getInstance("EC");
      generator.initialize(new ECGenParameterSpec("secp256r1"), random);
      return generator.generateKeyPair();
    }

    static ECPublicKey publicKey(byte[] uncompressed) throws GeneralSecurityException {
      if (uncompressed.length != 65 || uncompressed[0] != 0x04)
        throw new GeneralSecurityException("not an uncompressed P-256 point");
      var point =
          new ECPoint(
              new BigInteger(1, Arrays.copyOfRange(uncompressed, 1, 33)),
              new BigInteger(1, Arrays.copyOfRange(uncompressed, 33, 65)));
      return (ECPublicKey)
          KeyFactory.getInstance("EC").generatePublic(new ECPublicKeySpec(point, P256));
    }

    static PrivateKey privateKey(byte[] scalar) throws GeneralSecurityException {
      if (scalar.length != 32) throw new GeneralSecurityException("not a P-256 private key");
      return KeyFactory.getInstance("EC")
          .generatePrivate(new ECPrivateKeySpec(new BigInteger(1, scalar), P256));
    }

    static byte[] encode(ECPublicKey key) {
      return concat(new byte[] {4}, fixed(key.getW().getAffineX()), fixed(key.getW().getAffineY()));
    }

    private static byte[] fixed(BigInteger value) {
      byte[] bytes = value.toByteArray();
      byte[] out = new byte[32];
      int length = Math.min(bytes.length, 32);
      System.arraycopy(bytes, bytes.length - length, out, 32 - length, length);
      return out;
    }

    private static ECParameterSpec p256() {
      try {
        var parameters = AlgorithmParameters.getInstance("EC");
        parameters.init(new ECGenParameterSpec("secp256r1"));
        return parameters.getParameterSpec(ECParameterSpec.class);
      } catch (GeneralSecurityException exception) {
        throw new IllegalStateException(exception);
      }
    }
  }

  static byte[] concat(byte[]... parts) {
    var out = new ByteArrayOutputStream();
    for (byte[] part : parts) out.writeBytes(part);
    return out.toByteArray();
  }
}
