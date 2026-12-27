package com.hometools.apps.almacen.infrastructure.web;

import com.hometools.apps.almacen.application.ConflictException;
import com.hometools.apps.almacen.application.NotFoundException;
import com.hometools.apps.almacen.application.OwnerRequiredException;
import com.hometools.apps.almacen.application.StaleVersionException;
import com.hometools.apps.almacen.domain.model.DomainValidationException;
import io.micrometer.tracing.Span;
import io.micrometer.tracing.Tracer;
import java.net.URI;
import java.util.LinkedHashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/**
 * Todos los errores salen como Problem Details (RFC 9457, antes RFC 7807), con mensajes en español y el
 * {@code traceId} de la petición: con él se encuentran sus logs y su traza.
 */
@RestControllerAdvice
class ApiExceptionHandler extends ResponseEntityExceptionHandler {

    private static final String TYPE_BASE = "https://hometools.org/problems/";
    private static final Logger LOG = LoggerFactory.getLogger(ApiExceptionHandler.class);

    private final ObjectProvider<Tracer> tracer;

    ApiExceptionHandler(ObjectProvider<Tracer> tracer) {
        this.tracer = tracer;
    }

    @ExceptionHandler(DomainValidationException.class)
    ProblemDetail validation(DomainValidationException e) {
        ProblemDetail problem = problem(HttpStatus.BAD_REQUEST, "validation", "Datos no válidos", e.getMessage());
        problem.setProperty("errors", Map.of(e.field(), e.getMessage()));
        return problem;
    }

    @ExceptionHandler(NotFoundException.class)
    ProblemDetail notFound(NotFoundException e) {
        return problem(HttpStatus.NOT_FOUND, "not-found", "No encontrado", e.getMessage());
    }

    @ExceptionHandler(OwnerRequiredException.class)
    ProblemDetail ownerRequired(OwnerRequiredException e) {
        return problem(HttpStatus.FORBIDDEN, "owner-required", "Solo para propietarios", e.getMessage());
    }

    @ExceptionHandler(ConflictException.class)
    ProblemDetail conflict(ConflictException e) {
        return problem(HttpStatus.CONFLICT, e.code(), "No se puede hacer ahora", e.getMessage());
    }

    /** Dos peticiones a la vez que chocan en una regla de la base de datos, p. ej. entrar dos veces en un espacio. */
    @ExceptionHandler(DataIntegrityViolationException.class)
    ProblemDetail dataConflict(DataIntegrityViolationException e) {
        LOG.warn("Choque de datos: {}", e.getClass().getSimpleName());
        return problem(
                HttpStatus.CONFLICT,
                "conflict",
                "No se puede hacer ahora",
                "Alguien hizo un cambio a la vez. Reintenta");
    }

    @ExceptionHandler(StaleVersionException.class)
    ProblemDetail stale(StaleVersionException e) {
        return problem(HttpStatus.PRECONDITION_FAILED, "stale-version", "Los datos han cambiado", e.getMessage());
    }

    /** Cualquier fallo no previsto: 500 sin detalles internos; la causa queda en el log con el mismo traceId. */
    @ExceptionHandler(Exception.class)
    ProblemDetail unexpected(Exception e) throws Exception {
        if (e instanceof AccessDeniedException || e instanceof AuthenticationException) {
            throw e; // Los resuelve Spring Security (403/401).
        }
        LOG.error("Error no controlado", e);
        return problem(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "internal",
                "Error interno",
                "El servidor no pudo completar la operación");
    }

    @Override
    protected ResponseEntity<Object> handleExceptionInternal(
            Exception ex, Object body, HttpHeaders headers, HttpStatusCode statusCode, WebRequest request) {
        ResponseEntity<Object> response = super.handleExceptionInternal(ex, body, headers, statusCode, request);
        if (response != null && response.getBody() instanceof ProblemDetail problem) {
            withTraceId(problem);
        }
        return response;
    }

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        Map<String, String> errors = new LinkedHashMap<>();
        ex.getBindingResult()
                .getFieldErrors()
                .forEach(error ->
                        errors.putIfAbsent(error.getField(), translate(error.getCode(), error.getDefaultMessage())));
        ProblemDetail problem =
                problem(HttpStatus.BAD_REQUEST, "validation", "Datos no válidos", "Revisa los campos marcados");
        problem.setProperty("errors", errors);
        return ResponseEntity.badRequest().body(problem);
    }

    private static String translate(String code, String fallback) {
        if (code == null) {
            return fallback;
        }
        return switch (code) {
            case "NotNull", "NotBlank" -> "Este campo es obligatorio";
            case "Size" -> "Es demasiado largo";
            case "Min", "Max", "DecimalMin", "Digits" -> "Está fuera de los límites";
            default -> fallback;
        };
    }

    private ProblemDetail problem(HttpStatus status, String type, String title, String detail) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setType(URI.create(TYPE_BASE + type));
        problem.setTitle(title);
        return withTraceId(problem);
    }

    private ProblemDetail withTraceId(ProblemDetail problem) {
        Tracer current = tracer.getIfAvailable();
        Span span = current == null ? null : current.currentSpan();
        if (span != null && !span.context().traceId().isBlank()) {
            problem.setProperty("traceId", span.context().traceId());
        }
        return problem;
    }
}
