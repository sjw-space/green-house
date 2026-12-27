package com.greenhouse.backend.common.search;

import static org.assertj.core.api.Assertions.*;

import com.greenhouse.backend.common.search.NameIndex.Candidate;
import com.greenhouse.backend.common.search.NameIndex.Kind;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Entries are "name|alias|alias" and stand for themselves. */
class NameIndexTest {
  private static NameIndex<String> index(String... entries) {
    return new NameIndex<>(
        Arrays.stream(entries)
            .map(
                entry -> {
                  var names = List.of(entry.split("\\|"));
                  return new NameIndex.Entry<>(
                      names.getFirst(), names.getFirst(), names.subList(1, names.size()));
                })
            .toList());
  }

  @Test
  void onlyExactNamesAndAliasesIdentifyAnEntry() {
    var names = index("가람 핑크", "나래|Na 15|별칭", "Ca15");
    assertThat(names.match("가람핑크").exact()).isEqualTo("가람 핑크");
    assertThat(names.match("cA 15").exact()).isEqualTo("Ca15");
    assertThat(names.match("na15").exact()).isEqualTo("나래");
    assertThat(names.match("가람").exact()).isNull();
    assertThat(names.match("가람").candidates())
        .containsExactly(new Candidate<>("가람 핑크", Kind.PARTIAL));
    assertThat(names.match(" ").candidates()).isEmpty();
  }

  @Test
  void numbersFindEveryPrefixButNeverPartOfANumber() {
    var names = index("A1|A121", "B121|121호", "A12", "C1210", "50번");
    var written = names.match("121번 (부기)");
    assertThat(written.exact()).isNull();
    assertThat(written.candidates())
        .filteredOn(c -> c.kind() == Kind.NUMBER)
        .extracting(Candidate::value)
        .containsExactlyInAnyOrder("A1", "B121");
    assertThat(names.match("12번").candidates())
        .filteredOn(c -> c.kind() == Kind.NUMBER)
        .extracting(Candidate::value)
        .containsExactly("A12");
    assertThat(names.match("50번").exact()).isEqualTo("50번");
    assertThat(names.match("50").candidates().getFirst())
        .isEqualTo(new Candidate<>("50번", Kind.NUMBER));
    // The reading tool offers the same entries.
    assertThat(names.search("121번", v -> true, v -> false, 10)).contains("A1", "B121");
  }

  @Test
  void bracketsBelongToTheNameFirstAndAreNotesOtherwise() {
    var names = index("가람(중투)", "나래");
    assertThat(names.match("가람(중투)"))
        .isEqualTo(new NameIndex.Match<>("가람(중투)", List.of(), List.of()));
    assertThat(names.match("나래(레드)").exact()).isEqualTo("나래");
    assertThat(names.match("나래(레드)").notes()).containsExactly("레드");
  }

  @Test
  void ambiguousExactMatchesStayOpen() {
    var names = index("가람|공통", "나래|공통", "다솜|공 통|공통");
    var match = names.match("공통");
    assertThat(match.exact()).isNull();
    assertThat(match.candidates()).extracting(Candidate::value).containsExactly("가람", "나래", "다솜");
    // One entry reached through two aliases is still one entry.
    assertThat(index("다솜|공 통|공통").match("공통").exact()).isEqualTo("다솜");
    // A name wins over another entry's alias.
    assertThat(index("공통", "나래|공통").match("공통").exact()).isEqualTo("공통");
  }

  @Test
  void similarSpellingsAreOnlyCandidatesAndDigitsMustAgree() {
    var names = index("해피송", "대명석곡", "CA15", "무관한이름");
    assertThat(names.match("해피홍").candidates())
        .containsExactly(new Candidate<>("해피송", Kind.PARTIAL));
    assertThat(names.match("대엽석곡").exact()).isNull();
    assertThat(names.match("태명석곡").candidates())
        .containsExactly(new Candidate<>("대명석곡", Kind.SIMILAR));
    assertThat(index("CA15").match("CB16").candidates())
        .extracting(Candidate::kind)
        .doesNotContain(Kind.SIMILAR);
  }

  @Test
  void theClosestSpellingComesBeforeAnEntryThatOnlySharesAFragment() {
    var names = index("흰눈 화이트", "파이어버드", "옐로우돌", "옐로우돌 2");
    assertThat(names.match("화이어버드").candidates())
        .extracting(Candidate::value)
        .containsExactly("파이어버드", "흰눈 화이트");
    assertThat(names.match("옐로우돌투").candidates())
        .extracting(Candidate::value)
        .contains("옐로우돌", "옐로우돌 2");
  }

  @Test
  void aScopeLimitsBothLinksAndCandidates() {
    var names = index("하늘", "하늘 농원");
    assertThat(names.match("하늘", v -> v.contains("농원")).exact()).isNull();
    assertThat(names.match("하늘", v -> v.contains("농원")).candidates())
        .extracting(Candidate::value)
        .containsExactly("하늘 농원");
  }
}
