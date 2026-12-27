package com.greenhouse.backend.sales.api.partner;

import com.greenhouse.backend.common.search.NameIndex;
import java.util.Collection;
import java.util.List;
import java.util.Map;

public interface BusinessPartnerQueryApi {
  /** 호출 시점의 활성 거래처명 전체. 한 실행 안에서 재사용하면 검색마다 DB를 조회하지 않는다. */
  NameIndex<Option> openNameIndex();

  /** Active partner names in name order, for use as reference data only. */
  List<String> listActiveNames(int limit);

  record Option(Long id, String name, PartnerType partnerType, boolean active) {}

  /** Active auction houses by name, at most {@code limit}. */
  List<Identity> listActiveAuctionHouses(int limit);

  List<Long> findMatchingIds(PartnerTextMatch match, String value);

  Map<PartnerTextSearch, List<Long>> findMatchingIds(Collection<PartnerTextSearch> searches);

  Map<Long, Identity> getIdentities(Collection<Long> partnerIds);

  BusinessPartnerInfo getInfo(Long partnerId);

  BusinessPartnerInfo getActiveInfo(Long partnerId);

  Map<Long, BusinessPartnerInfo> getAllInfo(Collection<Long> partnerIds);

  record Identity(Long id, String name, PartnerType partnerType) {}
}
