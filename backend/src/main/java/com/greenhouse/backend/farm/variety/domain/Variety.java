package com.greenhouse.backend.farm.variety.domain;

import com.greenhouse.backend.common.domain.BaseEntity;
import com.greenhouse.backend.farm.orchid.domain.PotSizeCode;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.stream.Stream;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
    name = "varieties",
    uniqueConstraints =
        @UniqueConstraint(
            name = "uk_varieties_genus_name",
            columnNames = {"genus", "name"}))
public class Variety extends BaseEntity {

  public static final int ALIAS_MAX_LENGTH = 500;

  @Id
  @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "varieties_id_seq")
  @SequenceGenerator(
      name = "varieties_id_seq",
      sequenceName = "varieties_id_seq",
      allocationSize = 50)
  private Long id;

  @Column(nullable = false, unique = true, length = 50)
  private String code;

  @Column(nullable = false, length = 100)
  private String genus;

  @Column(nullable = false, length = 150)
  private String name;

  @Column(length = ALIAS_MAX_LENGTH)
  private String alias;

  @Column(name = "default_pot_size", length = 50)
  private String defaultPotSize;

  @Column(length = 7)
  private String color;

  @Column(name = "is_active", nullable = false)
  private boolean active;

  @Column(columnDefinition = "text")
  private String description;

  @Column(columnDefinition = "text")
  private String memo;

  public Variety(
      String code,
      String genus,
      String name,
      String alias,
      String defaultPotSize,
      boolean active,
      String description,
      String memo) {
    this(code, genus, name, alias, defaultPotSize, null, active, description, memo);
  }

  public Variety(
      String code,
      String genus,
      String name,
      String alias,
      String defaultPotSize,
      String color,
      boolean active,
      String description,
      String memo) {
    this.code = code;
    this.genus = genus;
    this.name = name;
    this.alias = alias;
    this.defaultPotSize = PotSizeCode.fromInput(defaultPotSize).getDisplayValue();
    this.color = color;
    this.active = active;
    this.description = description;
    this.memo = memo;
  }

  public void update(
      String genus,
      String name,
      String alias,
      String defaultPotSize,
      String color,
      String description,
      String memo) {
    this.genus = genus;
    this.name = name;
    this.alias = alias;
    this.defaultPotSize = PotSizeCode.fromInput(defaultPotSize).getDisplayValue();
    this.color = color;
    this.description = description;
    this.memo = memo;
  }

  /** An inactive variety cannot take over an active one: its groups would be unusable. */
  public boolean canAbsorb(Variety other) {
    return active || !other.active;
  }

  /** Keeps the name and aliases of a variety merged into this one as aliases. */
  public void absorbNames(Variety merged) {
    var aliases = new LinkedHashMap<String, String>();
    Stream.of(aliasNames(), Stream.of(merged.name), merged.aliasNames())
        .flatMap(names -> names)
        .forEach(alias -> aliases.putIfAbsent(nameKey(alias), alias));
    aliases.remove(nameKey(name));
    String joined = String.join(", ", aliases.values());
    if (joined.length() > ALIAS_MAX_LENGTH) {
      throw new IllegalArgumentException(
          "별칭이 %d자를 넘어 합칠 수 없습니다. 쓰지 않는 별칭을 먼저 지워 주세요.".formatted(ALIAS_MAX_LENGTH));
    }
    this.alias = joined.isEmpty() ? null : joined;
  }

  private Stream<String> aliasNames() {
    return alias == null
        ? Stream.empty()
        : Stream.of(alias.split(",")).map(String::strip).filter(value -> !value.isEmpty());
  }

  /** Spaces and letter case do not make another name, as in name search. */
  private static String nameKey(String value) {
    return value.replaceAll("[\\s\u00a0\u3000]", "").toLowerCase(Locale.ROOT);
  }

  public void deactivate() {
    this.active = false;
  }
}
