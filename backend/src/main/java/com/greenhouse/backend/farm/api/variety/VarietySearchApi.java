package com.greenhouse.backend.farm.api.variety;

import com.greenhouse.backend.common.search.NameIndex;
import java.util.List;
import java.util.Set;

public interface VarietySearchApi {
  /**
   * 호출 시점의 품종명·별명 전체(비활성 포함). 전표에서만 쓰는 이름은 전표에 쓴 적이 있는 것만 넣는다. 한 실행 안에서 재사용하면 검색마다 DB를 조회하지 않는다.
   */
  NameIndex<Option> openNameIndex();

  /** 식별자 검증용 일괄 조회. 비활성 품종도 포함하며 최대 500개만 허용한다. */
  List<Option> findOptionsByIds(Set<Long> ids);

  /** 이름이나 별칭에 검색어가 들어간 품종의 ID 전체. 과거 기록을 찾을 수 있도록 비활성 품종도 포함한다. */
  List<Long> findIdsByNameContaining(String keyword);

  /** 세션 초기 참고용 전체 이름. 활성 품종 중 수량과 무관하게 연결된 난 묶음이 있는 이름을 중복 제거한다. */
  List<String> findActiveNamesWithLinkedGroups();

  /** 품종관리에 등록된 속 이름. 과거 출하를 조회할 때 비활성 품종의 속도 포함한다. */
  List<String> findGenera();

  /** 원문 품종 확인용 등록 이름. 과거 출하를 비교할 수 있도록 비활성 품종과, 전표에 쓴 적이 있는 전표 전용 이름도 포함한다. */
  List<String> findRegisteredNames();

  record Option(Long id, String name, String genus, boolean active, VarietyKind kind) {
    public Option(Long id, String name, String genus, boolean active) {
      this(id, name, genus, active, VarietyKind.NAMED);
    }
  }
}
