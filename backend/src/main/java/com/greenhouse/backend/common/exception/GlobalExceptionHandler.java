package com.greenhouse.backend.common.exception;

import com.greenhouse.backend.common.api.ErrorResponse;
import java.util.List;
import java.util.Objects;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.validation.FieldError;
import org.springframework.validation.ObjectError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

/** Runs before {@link FallbackExceptionHandler}, which only handles what no advice matched. */
@Slf4j
@RestControllerAdvice
@Order(GlobalExceptionHandler.ORDER)
public class GlobalExceptionHandler {

  public static final int ORDER = Ordered.LOWEST_PRECEDENCE - 1;

  private static final String APPLICATION_PACKAGE = "com.greenhouse.backend.";
  private static final String WRONG_FORMAT = "값의 형식이 올바르지 않습니다.";

  @ExceptionHandler(QueryLimitExceededException.class)
  ResponseEntity<ErrorResponse> handleQueryLimit(QueryLimitExceededException exception) {
    return ResponseEntity.status(HttpStatus.UNPROCESSABLE_CONTENT)
        .body(ErrorResponse.of("QUERY_LIMIT_EXCEEDED", exception.getMessage(), List.of()));
  }

  @ExceptionHandler({
    ObjectOptimisticLockingFailureException.class,
    PessimisticLockingFailureException.class
  })
  ResponseEntity<ErrorResponse> handleConcurrentChange(Exception exception) {
    return ResponseEntity.status(HttpStatus.CONFLICT)
        .body(
            ErrorResponse.of(
                "CONCURRENT_MODIFICATION", "다른 요청이 먼저 처리되었습니다. 최신 상태를 확인하고 다시 요청해주세요.", List.of()));
  }

  @ExceptionHandler(CapacityConflictException.class)
  ResponseEntity<ErrorResponse> handleCapacityConflict(CapacityConflictException exception) {
    return ResponseEntity.status(HttpStatus.CONFLICT)
        .body(ErrorResponse.of("CAPACITY_CONFLICT", exception.getMessage(), List.of()));
  }

  @ExceptionHandler(ConflictException.class)
  ResponseEntity<ErrorResponse> handleConflict(ConflictException exception) {
    return ResponseEntity.status(HttpStatus.CONFLICT)
        .body(ErrorResponse.of(exception.getCode(), exception.getMessage(), List.of()));
  }

  @ExceptionHandler(NotFoundException.class)
  ResponseEntity<ErrorResponse> handleNotFound(NotFoundException exception) {
    return ResponseEntity.status(HttpStatus.NOT_FOUND)
        .body(ErrorResponse.of("NOT_FOUND", exception.getMessage(), List.of()));
  }

  @ExceptionHandler(DataIntegrityViolationException.class)
  ResponseEntity<ErrorResponse> handleDataIntegrityViolation(
      DataIntegrityViolationException exception) {
    return ResponseEntity.status(HttpStatus.CONFLICT)
        .body(
            ErrorResponse.of("DATA_INTEGRITY_CONFLICT", "데이터 정합성 제약으로 요청을 처리할 수 없습니다.", List.of()));
  }

  /**
   * Business rules report a refused request with a message written for the user. The same exception
   * from a library is a bug or an unchecked input: its text stays in the log.
   */
  @ExceptionHandler(IllegalArgumentException.class)
  ResponseEntity<ErrorResponse> handleIllegalArgument(IllegalArgumentException exception) {
    if (thrownByApplication(exception) && exception.getMessage() != null) {
      return invalidRequest(List.of(exception.getMessage()));
    }
    log.warn("Request failed on an argument the application did not check", exception);
    return invalidRequest(List.of());
  }

  @ExceptionHandler(MethodArgumentNotValidException.class)
  ResponseEntity<ErrorResponse> handleInvalidFields(MethodArgumentNotValidException exception) {
    return invalidRequest(
        exception.getBindingResult().getAllErrors().stream()
            .map(GlobalExceptionHandler::describe)
            .distinct()
            .sorted()
            .toList());
  }

  @ExceptionHandler(MissingServletRequestParameterException.class)
  ResponseEntity<ErrorResponse> handleMissingParameter(
      MissingServletRequestParameterException exception) {
    return invalidRequest(List.of(exception.getParameterName() + ": 값이 필요합니다."));
  }

  @ExceptionHandler(MethodArgumentTypeMismatchException.class)
  ResponseEntity<ErrorResponse> handleTypeMismatch(MethodArgumentTypeMismatchException exception) {
    return invalidRequest(List.of(exception.getName() + ": " + WRONG_FORMAT));
  }

  private static ResponseEntity<ErrorResponse> invalidRequest(List<String> details) {
    return ResponseEntity.badRequest()
        .body(ErrorResponse.of("VALIDATION_ERROR", "요청 값이 올바르지 않습니다.", details));
  }

  private static String describe(ObjectError error) {
    String message = Objects.requireNonNullElse(error.getDefaultMessage(), WRONG_FORMAT);
    if (!(error instanceof FieldError field)) return message;
    // The default message of a failed conversion names Java types.
    return field.getField() + ": " + (field.isBindingFailure() ? WRONG_FORMAT : message);
  }

  private static boolean thrownByApplication(Exception exception) {
    StackTraceElement[] trace = exception.getStackTrace();
    return trace.length > 0 && trace[0].getClassName().startsWith(APPLICATION_PACKAGE);
  }
}
