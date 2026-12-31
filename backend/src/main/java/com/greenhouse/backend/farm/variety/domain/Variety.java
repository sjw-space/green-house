package com.greenhouse.backend.farm.variety.domain;

import com.greenhouse.backend.common.domain.BaseEntity;
import com.greenhouse.backend.farm.api.variety.VarietyKind;
import com.greenhouse.backend.farm.orchid.domain.PotSizeCode;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.regex.Pattern;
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

  private static final String NAMELESS = "무명";
  private static final String MIXED = "혼합";
  private static final Pattern NUMBERED = Pattern.compile(NAMELESS + "(-\\d+)?");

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

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private VarietyKind kind = VarietyKind.NAMED;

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

  /** A cultivar that is kept and known by a number until it gets a name. */
  public static Variety unnamed(
      String code,
      String genus,
      long number,
      String alias,
      String defaultPotSize,
      String color,
      String description,
      String memo) {
    var variety =
        new Variety(
            code,
            genus,
            unnamedName(number),
            alias,
            defaultPotSize,
            color,
            true,
            description,
            memo);
    variety.kind = VarietyKind.UNNAMED;
    return variety;
  }

  public static Variety slipOnly(String code, String genus, VarietyKind kind) {
    var variety =
        new Variety(code, genus, slipName(genus, kind), null, null, null, true, null, null);
    variety.kind = kind;
    return variety;
  }

  public static String unnamedName(long number) {
    return NAMELESS + "-" + number;
  }

  /** What a slip line of this kind is called. */
  public static String slipName(String genus, VarietyKind kind) {
    return switch (kind) {
      case SLIP_NAMELESS -> NAMELESS;
      case SLIP_GENUS -> genus;
      case SLIP_MIXED -> MIXED;
      case NAMED, UNNAMED -> throw new IllegalArgumentException("전표에서만 쓰는 이름이 아닙니다.");
    };
  }

  /** These names stand for no single cultivar, so an ordinary variety cannot take one. */
  public static void requireCultivarName(String genus, String name) {
    String key = nameKey(name);
    if (NUMBERED.matcher(key).matches()) {
      throw new IllegalArgumentException("이름이 없는 꽃은 품종 등록에서 ‘아직 이름이 없음’을 체크해 주세요.");
    }
    if (key.equals(MIXED) || key.equals(nameKey(genus))) {
      throw new IllegalArgumentException(name + "은(는) 전표에서만 쓰는 이름이라 품종 이름으로 쓸 수 없습니다.");
    }
  }

  /** Different flowers share a slip-only entry, so nothing may treat it as one cultivar. */
  public void requireCultivar() {
    if (kind.slipOnly()) {
      throw new IllegalArgumentException(name + "은(는) 전표에서만 쓰는 이름입니다. 품종을 골라 주세요.");
    }
  }

  /** The number of a variety that gets a name stays as an alias. */
  public void update(
      String genus,
      String name,
      String alias,
      String defaultPotSize,
      String color,
      String description,
      String memo) {
    boolean named = kind == VarietyKind.UNNAMED && !nameKey(name).equals(nameKey(this.name));
    String number = this.name;
    this.genus = genus;
    this.name = name;
    this.alias = alias;
    this.defaultPotSize = PotSizeCode.fromInput(defaultPotSize).getDisplayValue();
    this.color = color;
    this.description = description;
    this.memo = memo;
    if (named) {
      kind = VarietyKind.NAMED;
      addAliases(Stream.of(number));
    }
  }

  /** An inactive variety cannot take over an active one: its groups would be unusable. */
  public boolean canAbsorb(Variety other) {
    return active || !other.active;
  }

  /** Keeps the name and aliases of a variety merged into this one as aliases. */
  public void absorbNames(Variety merged) {
    addAliases(Stream.concat(Stream.of(merged.name), merged.aliasNames()));
  }

  private void addAliases(Stream<String> names) {
    var aliases = new LinkedHashMap<String, String>();
    Stream.concat(aliasNames(), names).forEach(alias -> aliases.putIfAbsent(nameKey(alias), alias));
    aliases.remove(nameKey(name));
    String joined = String.join(", ", aliases.values());
    if (joined.length() > ALIAS_MAX_LENGTH) {
      throw new IllegalArgumentException(
          "별칭이 %d자를 넘습니다. 쓰지 않는 별칭을 먼저 지워 주세요.".formatted(ALIAS_MAX_LENGTH));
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
