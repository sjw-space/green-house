package com.greenhouse.backend.ai.slip.application.replay;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import com.fasterxml.jackson.core.type.TypeReference;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.slf4j.LoggerFactory;

/**
 * Scores readings kept in a local directory: {@code <data dir> <output dir> [readings file]
 * [previous cells.json]}. The data holds real transactions, so it stays outside version control.
 */
public final class SlipReplayCli {
  private SlipReplayCli() {}

  public static void main(String[] args) throws IOException {
    ((Logger) LoggerFactory.getLogger(Logger.ROOT_LOGGER_NAME)).setLevel(Level.WARN);
    var data = Path.of(args[0]);
    var output = Path.of(args[1]);
    var readings = data.resolve(args.length > 2 && !args[2].isBlank() ? args[2] : "readings.json");
    var input =
        SlipReplayData.load(data.resolve("truth.json"), readings, data.resolve("catalog.json"));
    List<SlipReplayEvaluation.Cell> previous =
        args.length > 3 && !args[3].isBlank()
            ? SlipReplayData.MAPPER.readValue(
                Files.readAllBytes(Path.of(args[3])), new TypeReference<>() {})
            : null;
    var evaluation = SlipReplayEvaluation.of(input);
    var report = SlipReplayReport.of(input.readings(), evaluation, previous);
    Files.createDirectories(output);
    Files.writeString(output.resolve("report.md"), report);
    SlipReplayData.MAPPER
        .writerWithDefaultPrettyPrinter()
        .writeValue(output.resolve("cells.json").toFile(), evaluation.cells());
    System.out.println(report);
  }
}
