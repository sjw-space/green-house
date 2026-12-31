package com.greenhouse.backend.farm.variety.repository;

import static com.greenhouse.backend.farm.variety.domain.QVariety.variety;

import com.greenhouse.backend.farm.api.variety.VarietyKind;
import com.greenhouse.backend.farm.variety.domain.Variety;
import com.querydsl.core.BooleanBuilder;
import com.querydsl.core.types.Projections;
import com.querydsl.core.types.dsl.BooleanExpression;
import com.querydsl.jpa.impl.JPAQueryFactory;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.support.PageableExecutionUtils;

@RequiredArgsConstructor
public class VarietyRepositoryImpl implements VarietyRepositoryCustom {

  private final JPAQueryFactory queryFactory;

  @Override
  public List<VarietySearchNameProjection> findSearchNames() {
    return queryFactory
        .select(
            Projections.constructor(
                VarietySearchNameProjection.class,
                variety.id,
                variety.name,
                variety.alias,
                variety.genus,
                variety.active,
                variety.kind))
        .from(variety)
        .orderBy(variety.active.desc(), variety.name.asc(), variety.genus.asc(), variety.id.asc())
        .fetch();
  }

  @Override
  public Page<Variety> search(
      String keyword, String genus, Boolean active, Boolean unnamed, Pageable pageable) {
    BooleanBuilder conditions = conditions(keyword, genus, active).and(kindIn(unnamed));
    List<Variety> content =
        queryFactory
            .selectFrom(variety)
            .where(conditions)
            .orderBy(variety.active.desc(), variety.genus.asc(), variety.name.asc())
            .offset(pageable.getOffset())
            .limit(pageable.getPageSize())
            .fetch();
    // Skips the count query when the page itself shows the total (first or last page).
    return PageableExecutionUtils.getPage(
        content,
        pageable,
        () -> {
          Long total =
              queryFactory.select(variety.id.count()).from(variety).where(conditions).fetchOne();
          return total == null ? 0 : total;
        });
  }

  @Override
  public List<Long> findIdsByNameContaining(String keyword) {
    return queryFactory
        .select(variety.id)
        .from(variety)
        .where(nameContains(keyword.trim().toLowerCase()))
        .orderBy(variety.id.asc())
        .fetch();
  }

  @Override
  public List<String> findDistinctGenera() {
    return queryFactory
        .select(variety.genus)
        .distinct()
        .from(variety)
        .orderBy(variety.genus.asc())
        .fetch();
  }

  @Override
  public List<VarietyNameProjection> findActiveNames() {
    return queryFactory
        .select(
            Projections.constructor(
                VarietyNameProjection.class, variety.id, variety.genus, variety.name))
        .from(variety)
        .where(variety.active.isTrue(), kindIn(null))
        .orderBy(variety.genus.asc(), variety.name.asc())
        .fetch();
  }

  private BooleanBuilder conditions(String keyword, String genus, Boolean active) {
    return new BooleanBuilder()
        .and(keywordContains(keyword))
        .and(genusEq(genus))
        .and(activeEq(active));
  }

  private BooleanBuilder keywordContains(String keyword) {
    if (isBlank(keyword)) {
      return null;
    }
    String normalizedKeyword = keyword.trim().toLowerCase();
    return new BooleanBuilder()
        .or(variety.code.lower().contains(normalizedKeyword))
        .or(variety.genus.lower().contains(normalizedKeyword))
        .or(nameContains(normalizedKeyword));
  }

  private BooleanExpression nameContains(String normalizedKeyword) {
    return variety
        .name
        .lower()
        .contains(normalizedKeyword)
        .or(variety.alias.lower().contains(normalizedKeyword));
  }

  private BooleanExpression genusEq(String genus) {
    return isBlank(genus) ? null : variety.genus.eq(genus);
  }

  private BooleanExpression kindIn(Boolean unnamed) {
    if (unnamed == null) return variety.kind.in(VarietyKind.NAMED, VarietyKind.UNNAMED);
    return variety.kind.eq(unnamed ? VarietyKind.UNNAMED : VarietyKind.NAMED);
  }

  private BooleanExpression activeEq(Boolean active) {
    return active == null ? null : variety.active.eq(active);
  }

  private boolean isBlank(String value) {
    return value == null || value.isBlank();
  }
}
