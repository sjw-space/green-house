package com.greenhouse.backend.ai.slip.application.replay;

import com.greenhouse.backend.ai.slip.application.replay.SlipReplayEvaluation.Cell;
import com.greenhouse.backend.ai.slip.application.replay.SlipReplayEvaluation.Score;
import java.util.*;
import java.util.function.Predicate;
import java.util.stream.Collectors;

/** Markdown summary of one evaluation, optionally against the output of an earlier run. */
final class SlipReplayReport {
  private static final Predicate<Cell> READING = Cell::readingMatches;
  private static final Predicate<Cell> OUTPUT = Cell::outputMatches;

  private final StringBuilder out = new StringBuilder();

  static String of(
      SlipReplayData.Readings source, SlipReplayEvaluation evaluation, List<Cell> previous) {
    var report = new SlipReplayReport();
    report.write(source, evaluation, previous);
    return report.out.toString();
  }

  private void write(
      SlipReplayData.Readings source, SlipReplayEvaluation evaluation, List<Cell> previous) {
    boolean recorded = source.mode() == SlipReplayData.Mode.RECORDED;
    line("# 사진 전표 판독 평가: " + source.label());
    line("");
    line(
        recorded
            ? "기존 판독 결과 재생. 서버 규칙만 측정하며 모델 판독 개선을 뜻하지 않는다."
            : "같은 사진 재판독. 모델 판독과 서버 규칙을 함께 측정한다.");
    line("");
    var all = evaluation.cells();
    var general = evaluation.general();
    line("| 대상 | 지표 | 판독값 | 서버 처리 후 |");
    line("|---|---|---:|---:|");
    summary("일반 비교", general);
    summary("전체(별도 평가 포함)", all);
    line("");
    line("## 일반 비교 항목별");
    line("");
    line("| 항목 | 판독값 일치 | 처리 후 일치 | 누락 | 오인식 | 불필요한 값 | 표시된 오류 | 미표시 오류 | 맞는데 표시 |");
    line("|---|---:|---:|---:|---:|---:|---:|---:|---:|");
    for (var field : SlipReplayField.values())
      detail(field.name(), general.stream().filter(c -> c.field() == field).toList());
    detail("합계", general);
    line("");
    line("## 별도 평가");
    line("");
    line("| 구분 | 판독값 일치 | 처리 후 일치 | 누락 | 오인식 | 불필요한 값 | 표시된 오류 | 미표시 오류 | 맞는데 표시 |");
    line("|---|---:|---:|---:|---:|---:|---:|---:|---:|");
    all.stream()
        .filter(c -> c.category() != null)
        .collect(Collectors.groupingBy(Cell::category, TreeMap::new, Collectors.toList()))
        .forEach(this::detail);
    line("");
    var bundles = evaluation.bundles();
    line(
        "합산 묶음 %d개: 배분 일치 %d, 총수량 유지 %d, 전 행 검토 표시 %d"
            .formatted(
                bundles.size(),
                bundles.stream().filter(b -> b.divided()).count(),
                bundles.stream().filter(b -> b.totalKept()).count(),
                bundles.stream().filter(b -> b.reviewed()).count()));
    var unlinked = evaluation.unlinked();
    line("");
    line(
        "미연결 품종 %d행: 후보에 정답 포함 %d, 첫 후보가 정답 %d"
            .formatted(
                unlinked.size(),
                unlinked.stream().filter(u -> u.rank() > 0).count(),
                unlinked.stream().filter(u -> u.rank() == 1).count()));
    if (!unlinked.isEmpty()) {
      line("");
      line("| 전표 | 품목 | 원문 | 후보 수 | 정답 순위 |");
      line("|---|---:|---|---:|---:|");
      for (var u : unlinked)
        line(
            "| %s | %d | %s | %d | %s |"
                .formatted(
                    u.slipId(),
                    u.item() + 1,
                    Objects.toString(u.written(), ""),
                    u.offered(),
                    u.rank() == 0 ? "-" : u.rank()));
    }
    changes("판독값이 맞았으나 처리 후 틀린 항목", all, c -> c.readingMatches() && !c.outputMatches());
    changes("처리 후 맞게 된 항목", all, c -> !c.readingMatches() && c.outputMatches());
    changes("미표시 오류", all, c -> !c.outputMatches() && !c.reviewed());
    if (previous != null) {
      var before = previous.stream().collect(Collectors.toMap(SlipReplayReport::key, c -> c));
      changes(
          "이전 실행보다 나빠진 항목",
          all,
          c -> {
            var old = before.get(key(c));
            return !c.outputMatches() && (old == null || old.outputMatches());
          });
      changes(
          "이전 실행보다 좋아진 항목",
          all,
          c -> {
            var old = before.get(key(c));
            return c.outputMatches() && old != null && !old.outputMatches();
          });
    }
  }

  private void summary(String scope, List<Cell> cells) {
    row(scope, "필드", SlipReplayEvaluation::fields, cells);
    row(scope, "전표", SlipReplayEvaluation::slips, cells);
    row(scope, "품목", SlipReplayEvaluation::items, cells);
    row(scope, "수량·단가 동시", SlipReplayEvaluation::quantityAndPrice, cells);
  }

  private interface Measure {
    Score apply(List<Cell> cells, Predicate<Cell> matches);
  }

  private void row(String scope, String name, Measure measure, List<Cell> cells) {
    line(
        "| %s | %s | %s | %s |"
            .formatted(scope, name, measure.apply(cells, READING), measure.apply(cells, OUTPUT)));
  }

  private void detail(String name, List<Cell> cells) {
    if (cells.isEmpty()) return;
    var wrong = cells.stream().filter(c -> !c.outputMatches()).toList();
    line(
        "| %s | %s | %s | %d | %d | %d | %d | %d | %d |"
            .formatted(
                name,
                SlipReplayEvaluation.fields(cells, READING),
                SlipReplayEvaluation.fields(cells, OUTPUT),
                wrong.stream().filter(c -> c.output() == null).count(),
                wrong.stream().filter(c -> c.output() != null && c.truth() != null).count(),
                wrong.stream().filter(c -> c.truth() == null).count(),
                wrong.stream().filter(Cell::reviewed).count(),
                wrong.stream().filter(c -> !c.reviewed()).count(),
                cells.stream().filter(c -> c.outputMatches() && c.reviewed()).count()));
  }

  private void changes(String title, List<Cell> cells, Predicate<Cell> selected) {
    var found = cells.stream().filter(selected).toList();
    line("");
    line("## %s: %d".formatted(title, found.size()));
    if (found.isEmpty()) return;
    line("");
    line("| 전표 | 품목 | 항목 | 판독값 | 처리 후 | 정답 | 구분 |");
    line("|---|---:|---|---|---|---|---|");
    for (var c : found)
      line(
          "| %s | %s | %s | %s | %s | %s | %s |"
              .formatted(
                  c.slipId(),
                  c.item() == null ? "" : c.item() + 1,
                  c.field(),
                  Objects.toString(c.reading(), ""),
                  Objects.toString(c.output(), ""),
                  Objects.toString(c.truth(), ""),
                  Objects.toString(c.category(), "")));
  }

  private static String key(Cell c) {
    return c.slipId() + ":" + c.item() + ":" + c.field();
  }

  private void line(String text) {
    out.append(text).append('\n');
  }
}
