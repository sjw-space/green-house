package com.greenhouse.backend.sales.document.application;

import static com.greenhouse.backend.sales.document.domain.QSalesSlip.salesSlip;
import static com.greenhouse.backend.sales.document.domain.QSalesSlipItem.salesSlipItem;

import com.greenhouse.backend.sales.api.document.SalesPerformanceApi;
import com.greenhouse.backend.sales.api.document.SalesSpecGrade;
import com.greenhouse.backend.sales.api.document.SalesType;
import com.greenhouse.backend.sales.document.domain.SalesSlip;
import com.greenhouse.backend.sales.document.spi.AuctionDocumentPort;
import com.greenhouse.backend.sales.document.spi.AuctionDocumentPort.LotResult;
import com.greenhouse.backend.sales.document.spi.DirectDocumentAccountingPort;
import com.querydsl.core.types.Projections;
import com.querydsl.core.types.dsl.BooleanExpression;
import com.querydsl.jpa.impl.JPAQueryFactory;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class SalesPerformanceReader implements SalesPerformanceApi {

  private static final int IN_CHUNK = 500;

  private final JPAQueryFactory queryFactory;
  private final DirectDocumentAccountingPort accounting;
  private final AuctionDocumentPort auctions;

  /** Completed slip item with the attributes the performance report groups by. */
  public record ItemRow(
      Long itemId,
      Long documentId,
      LocalDate saleDate,
      Long partnerId,
      Long varietyId,
      String genus,
      String spec,
      Long lotId,
      Integer quantity,
      Integer amount) {}

  @Override
  public List<Fact> collect(Query query) {
    var facts = new ArrayList<Fact>();
    if (query.salesType() == null || query.salesType() == SalesType.DIRECT)
      facts.addAll(directFacts(query));
    if (query.salesType() == null || query.salesType() == SalesType.AUCTION)
      facts.addAll(
          query.auctionDateBasis() == AuctionDateBasis.AUCTION
              ? auctionFactsByAuctionDate(query)
              : auctionFactsByShipmentDate(query));
    return List.copyOf(facts);
  }

  @Override
  public List<AuctionLot> collectAuctionLots(Query query) {
    if (query.salesType() == SalesType.DIRECT) return List.of();
    var items =
        itemQuery(query, SalesType.AUCTION, salesSlip.saleDate.between(query.from(), query.to()))
            .stream()
            .filter(item -> item.lotId() != null)
            .toList();
    if (items.isEmpty()) return List.of();
    var rounds = auctions.findRoundsByLotIds(items.stream().map(ItemRow::lotId).toList());
    return items.stream()
        .map(
            item ->
                new AuctionLot(
                    item.lotId(),
                    item.saleDate(),
                    item.partnerId(),
                    item.varietyId(),
                    SalesSpecGrade.of(genus(item), item.spec()),
                    rounds.getOrDefault(item.lotId(), List.of())))
        .toList();
  }

  private List<Fact> directFacts(Query query) {
    var items =
        itemQuery(query, SalesType.DIRECT, salesSlip.saleDate.between(query.from(), query.to()));
    if (items.isEmpty()) return List.of();
    var amountChanges = accounting.findItemAmountChanges(query.from(), query.to());
    var returned = accounting.findItemReturnedQuantities(query.from(), query.to());
    return items.stream()
        .map(
            item ->
                fact(
                    item,
                    SalesType.DIRECT,
                    item.saleDate(),
                    value(item.amount()) + amountChanges.getOrDefault(item.itemId(), 0L),
                    value(item.quantity()) - returned.getOrDefault(item.itemId(), 0L)))
        .filter(SalesPerformanceReader::hasValue)
        .toList();
  }

  private List<Fact> auctionFactsByShipmentDate(Query query) {
    var items =
        itemQuery(query, SalesType.AUCTION, salesSlip.saleDate.between(query.from(), query.to()));
    var lotIds = items.stream().map(ItemRow::lotId).filter(Objects::nonNull).toList();
    if (lotIds.isEmpty()) return List.of();
    var totals =
        auctions.findLotResultsByLotIds(lotIds).stream()
            .collect(
                Collectors.groupingBy(
                    LotResult::lotId,
                    Collectors.teeing(
                        Collectors.summingLong(LotResult::amount),
                        Collectors.summingLong(LotResult::soldQuantity),
                        (amount, quantity) -> new long[] {amount, quantity})));
    return items.stream()
        .filter(item -> totals.containsKey(item.lotId()))
        .map(
            item -> {
              long[] total = totals.get(item.lotId());
              return fact(item, SalesType.AUCTION, item.saleDate(), total[0], total[1]);
            })
        .filter(SalesPerformanceReader::hasValue)
        .toList();
  }

  private List<Fact> auctionFactsByAuctionDate(Query query) {
    var results = auctions.findLotResultsByAuctionDate(query.from(), query.to());
    if (results.isEmpty()) return List.of();
    var lotIds = results.stream().map(LotResult::lotId).distinct().toList();
    var itemsByLot = new HashMap<Long, ItemRow>();
    for (int offset = 0; offset < lotIds.size(); offset += IN_CHUNK) {
      var chunk = lotIds.subList(offset, Math.min(offset + IN_CHUNK, lotIds.size()));
      itemQuery(query, SalesType.AUCTION, salesSlipItem.auctionShipmentLotId.in(chunk))
          .forEach(item -> itemsByLot.put(item.lotId(), item));
    }
    return results.stream()
        .filter(result -> itemsByLot.containsKey(result.lotId()))
        .map(
            result ->
                fact(
                    itemsByLot.get(result.lotId()),
                    SalesType.AUCTION,
                    result.auctionDate(),
                    result.amount(),
                    result.soldQuantity()))
        .filter(SalesPerformanceReader::hasValue)
        .toList();
  }

  private List<ItemRow> itemQuery(Query query, SalesType salesType, BooleanExpression range) {
    return queryFactory
        .select(
            Projections.constructor(
                ItemRow.class,
                salesSlipItem.id,
                salesSlip.id,
                salesSlip.saleDate,
                salesSlip.partnerId,
                salesSlipItem.varietyId,
                salesSlipItem.genus,
                salesSlipItem.spec,
                salesSlipItem.auctionShipmentLotId,
                salesSlipItem.quantity,
                salesSlipItem.amount))
        .from(salesSlipItem)
        .join(salesSlipItem.salesSlip, salesSlip)
        .where(
            Stream.of(
                    range,
                    salesSlip.salesType.eq(salesType),
                    salesSlip.salesStatus.in(completedStatus(salesType)),
                    query.partnerId() == null ? null : salesSlip.partnerId.eq(query.partnerId()),
                    query.varietyId() == null
                        ? null
                        : salesSlipItem.varietyId.eq(query.varietyId()),
                    query.genus() == null ? null : salesSlipItem.genus.eq(query.genus()))
                .filter(Objects::nonNull)
                .toArray(BooleanExpression[]::new))
        .fetch();
  }

  private static Collection<String> completedStatus(SalesType salesType) {
    return List.of(
        salesType == SalesType.AUCTION
            ? SalesSlip.STATUS_AUCTION_SHIPMENT_COMPLETED
            : SalesSlip.STATUS_DIRECT_OUTBOUND_COMPLETED);
  }

  private static Fact fact(
      ItemRow item, SalesType salesType, LocalDate date, long amount, long quantity) {
    String genus = genus(item);
    return new Fact(
        item.documentId(),
        salesType,
        date,
        item.partnerId(),
        item.varietyId(),
        genus,
        SalesSpecGrade.of(genus, item.spec()),
        amount,
        quantity);
  }

  private static String genus(ItemRow item) {
    return item.genus() == null || item.genus().isBlank() ? null : item.genus().strip();
  }

  private static boolean hasValue(Fact fact) {
    return fact.amount() != 0 || fact.quantity() != 0;
  }

  private static long value(Integer value) {
    return value == null ? 0L : value;
  }
}
