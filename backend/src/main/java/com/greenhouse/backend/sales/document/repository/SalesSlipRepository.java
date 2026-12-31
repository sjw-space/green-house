package com.greenhouse.backend.sales.document.repository;

import com.greenhouse.backend.sales.document.domain.SalesSlip;
import com.greenhouse.backend.sales.document.domain.SalesSlipItem;
import jakarta.persistence.LockModeType;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SalesSlipRepository
    extends JpaRepository<SalesSlip, Long>, SalesSlipRepositoryCustom {

  @Query(
      "select s.id as id, s.partnerId as partnerId from SalesSlip s where s.id in :ids and s.salesType = com.greenhouse.backend.sales.api.document.SalesType.DIRECT")
  List<PaymentOwner> findPaymentOwners(Collection<Long> ids);

  interface PaymentOwner {
    Long getId();

    Long getPartnerId();
  }

  @Query("select slip.partnerId from SalesSlip slip where slip.id = :id")
  Optional<Long> findPartnerId(@Param("id") Long id);

  /**
   * How many slips the unfiltered list shows before this one, in the order of {@link #searchPage}.
   * The first date condition repeats the second so the date index bounds the count.
   */
  @Query(
      """
      select (select count(ahead.id) from SalesSlip ahead
              where ahead.saleDate >= slip.saleDate
                and (ahead.saleDate > slip.saleDate or ahead.id > slip.id))
      from SalesSlip slip where slip.id = :id
      """)
  Optional<Long> findListPosition(@Param("id") Long id);

  @Query(
      "select s from SalesSlip s where s.partnerId = :partnerId and s.salesType = com.greenhouse.backend.sales.api.document.SalesType.DIRECT and s.salesStatus <> '취소' and (:keyword = '' or cast(s.id as string) = :keyword)")
  Page<SalesSlip> findPaymentTargets(Long partnerId, String keyword, Pageable pageable);

  @Query(
      "select item.salesSlip.id from SalesSlipItem item where item.auctionShipmentLotId = :lotId "
          + "and item.salesSlip.salesType = com.greenhouse.backend.sales.api.document.SalesType.AUCTION")
  Optional<Long> findAuctionDocumentIdByLotId(@Param("lotId") Long lotId);

  @Query(
      "select distinct slip.id from SalesSlip slip join slip.items item where item.auctionShipmentLotId in :lotIds order by slip.id")
  List<Long> findAuctionDocumentIdsByLotIds(@Param("lotIds") List<Long> lotIds);

  boolean existsByAuctionShipmentId(Long auctionShipmentId);

  @Query(
      "select slip.auctionShipmentId as shipmentId, slip.id as documentId from SalesSlip slip where slip.auctionShipmentId in :shipmentIds and slip.salesType = com.greenhouse.backend.sales.api.document.SalesType.AUCTION")
  List<AuctionDocumentIdRow> findAuctionDocumentsByShipmentIds(Collection<Long> shipmentIds);

  interface AuctionDocumentIdRow {
    Long getShipmentId();

    Long getDocumentId();
  }

  @Query(
      """
			select slip.auctionShipmentId from SalesSlip slip
			where slip.auctionShipmentId in :shipmentIds
			""")
  List<Long> findUsedAuctionShipmentIds(@Param("shipmentIds") Collection<Long> shipmentIds);

  @EntityGraph(attributePaths = {"items"})
  Optional<SalesSlip> findWithDetailsById(Long id);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select slip from SalesSlip slip where slip.id = :id")
  Optional<SalesSlip> findForUpdateById(@Param("id") Long id);

  @Query(
      """
      select item from SalesSlipItem item
      left join fetch item.allocations allocation
      where item.salesSlip.id = :salesSlipId
      order by item.id, allocation.id
      """)
  List<SalesSlipItem> findItemsWithAllocationsBySalesSlipId(@Param("salesSlipId") Long salesSlipId);

  @Query(
      """
			select coalesce(sum(coalesce(s.remainingAmount, s.totalAmount)), 0)
			from SalesSlip s
			where s.partnerId = :partnerId
			  and (s.salesType is null or s.salesType = com.greenhouse.backend.sales.api.document.SalesType.DIRECT)
			  and s.salesStatus <> '취소'
			""")
  Long sumDirectReceivableByPartnerId(@Param("partnerId") Long partnerId);

  @Query(
      """
      select item.varietyId as varietyId, item.genus as genus, item.spec as spec,
             min(item.unitPrice) as lowest, max(item.unitPrice) as highest,
             count(item) as itemCount
      from SalesSlipItem item join item.salesSlip slip
      where item.varietyId in :varietyIds
        and item.unitPrice > 0 and item.quantity > 0
        and slip.salesType = com.greenhouse.backend.sales.api.document.SalesType.DIRECT
        and slip.salesStatus = :status
        and slip.saleDate > :after and slip.saleDate <= :until
      group by item.varietyId, item.genus, item.spec
      """)
  List<DirectPriceRow> findDirectPriceRanges(
      Collection<Long> varietyIds, LocalDate after, LocalDate until, String status);

  interface DirectPriceRow {
    Long getVarietyId();

    String getGenus();

    String getSpec();

    Integer getLowest();

    Integer getHighest();

    Long getItemCount();
  }

  @Query(
      """
      select item.varietyId as varietyId, count(item) as itemCount from SalesSlipItem item
      where item.varietyId in :varietyIds group by item.varietyId
      """)
  List<VarietyItemCount> countItemsByVarietyIds(Collection<Long> varietyIds);

  interface VarietyItemCount {
    Long getVarietyId();

    Long getItemCount();
  }

  /** Row locks only; no slip is loaded, so none is written back. */
  @Query(
      value =
          """
          select slip.id from sales_slips slip
          where slip.id in (select item.sales_slip_id from sales_slip_items item
                            where item.variety_id = :varietyId)
          order by slip.id for update
          """,
      nativeQuery = true)
  List<Long> lockSlipsOfVariety(Long varietyId);

  @Query("select item.id from SalesSlipItem item where item.varietyId = :varietyId")
  List<Long> findItemIdsByVarietyId(Long varietyId);

  @Modifying(flushAutomatically = true)
  @Query("update SalesSlipItem item set item.varietyId = :toId where item.varietyId = :fromId")
  int reassignVariety(Long fromId, Long toId);

  @Query("select count(item) from SalesSlipItem item")
  long countItems();

  @Query("select count(snapshot) from SalesOrchidGroupSnapshot snapshot")
  long countOrchidGroupSnapshots();
}
