package com.athleet.core.common.logging;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

/**
 * Gives every request a request id (taken from a well-formed {@code X-Request-Id} header, otherwise generated), puts it
 * in the logging context, returns it in the response header and writes one access-log line when the request ends.
 * Runs before Spring Security so rejected requests are logged too. The query string is never logged: it can carry
 * signatures and search text.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class RequestLoggingFilter extends OncePerRequestFilter {

    public static final String HEADER = "X-Request-Id";
    public static final String MDC_REQUEST_ID = "requestId";
    public static final String MDC_USER_ID = "userId";

    private static final Logger log = LoggerFactory.getLogger(RequestLoggingFilter.class);
    private static final Pattern SAFE_ID = Pattern.compile("^[A-Za-z0-9._-]{8,64}$");
    private static final Pattern UNSAFE_CHARS = Pattern.compile("[^\\x21-\\x7E]");
    private static final int MAX_PATH = 200;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String incoming = request.getHeader(HEADER);
        String requestId = incoming != null && SAFE_ID.matcher(incoming).matches() ? incoming : UUID.randomUUID().toString();
        MDC.put(MDC_REQUEST_ID, requestId);
        response.setHeader(HEADER, requestId);
        long start = System.nanoTime();
        try {
            chain.doFilter(request, response);
        } finally {
            logRequest(request, response.getStatus(), TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - start));
            MDC.remove(MDC_USER_ID);
            MDC.remove(MDC_REQUEST_ID);
        }
    }

    private static void logRequest(HttpServletRequest request, int status, long millis) {
        String path = request.getRequestURI();
        boolean probe = path != null && path.startsWith("/actuator/health");
        if (probe && status < 400) {
            return; // load balancer / orchestrator probes would drown the log
        }
        String method = clean(request.getMethod());
        String safePath = clean(path);
        if (status >= 500) {
            log.warn("{} {} -> {} in {} ms", method, safePath, status, millis);
        } else {
            log.info("{} {} -> {} in {} ms", method, safePath, status, millis);
        }
    }

    /** Keeps log lines single-line and bounded: control and non-ASCII characters become '?'. */
    private static String clean(String value) {
        if (value == null) return "-";
        String bounded = value.length() > MAX_PATH ? value.substring(0, MAX_PATH) + "..." : value;
        return UNSAFE_CHARS.matcher(bounded).replaceAll("?");
    }
}
