package com.athleet.core.common.security;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.databind.BeanProperty;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.JsonDeserializer;
import com.fasterxml.jackson.databind.Module;
import com.fasterxml.jackson.databind.deser.ContextualDeserializer;
import com.fasterxml.jackson.databind.deser.std.StdScalarDeserializer;
import com.fasterxml.jackson.databind.deser.std.StringDeserializer;
import com.fasterxml.jackson.databind.module.SimpleModule;
import org.springframework.context.annotation.Bean;
import org.springframework.web.bind.WebDataBinder;
import org.springframework.web.bind.annotation.InitBinder;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.beans.PropertyEditorSupport;
import java.io.IOException;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * The single place where text sent to the API is sanitised (SAST: stored XSS / HTML injection). Every controller gets it
 * without doing anything:
 * <ul>
 *   <li>JSON request bodies: every String value, including strings inside lists, arrays and maps.</li>
 *   <li>Query, path, header and form parameters bound to String.</li>
 *   <li>CSV imports call {@link #clean} on each cell.</li>
 * </ul>
 * What is removed: HTML tags (and the whole content of script, style, iframe, object and embed blocks), a leading
 * {@code javascript:} or {@code vbscript:} scheme, and control characters other than tab and line breaks. Ordinary
 * text is left as it is: {@code &}, quotes and a {@code <} not followed by a letter (as in {@code age < 10}) survive.
 * <p>
 * Not sanitised: passwords (any property whose name contains "password"), properties marked {@link RawInput}, and
 * {@code @RequestBody String} (e.g. payment webhooks, whose signature covers the exact bytes).
 */
@RestControllerAdvice
public class InputSanitizer {

    /** Keep this property's text exactly as sent. Use only where the value is never shown as HTML. */
    @Retention(RetentionPolicy.RUNTIME)
    @Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.METHOD, ElementType.RECORD_COMPONENT})
    public @interface RawInput {
    }

    private static final Pattern DANGEROUS_BLOCK = Pattern.compile(
            "<\\s*(script|style|iframe|object|embed)\\b[^>]*>.*?<\\s*/\\s*\\1\\s*>",
            Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
    private static final Pattern TAG = Pattern.compile("<\\s*/?\\s*[a-zA-Z!?][^>]*>");
    private static final Pattern UNCLOSED_TAG_AT_END = Pattern.compile("<\\s*/?\\s*[a-zA-Z!?][^<>]*$");
    private static final Pattern SCRIPT_SCHEME = Pattern.compile("^\\s*(javascript|vbscript)\\s*:", Pattern.CASE_INSENSITIVE);
    private static final Pattern CONTROL = Pattern.compile("[\\p{Cntrl}&&[^\\t\\r\\n]]");

    /** The text with markup and control characters removed; null and empty stay as they are. */
    public static String clean(String text) {
        if (text == null || text.isEmpty()) {
            return text;
        }
        String out = CONTROL.matcher(text).replaceAll("");
        String before;
        do { // repeat so nested input such as "<scr<script>ipt>" cannot rebuild a tag
            before = out;
            out = DANGEROUS_BLOCK.matcher(out).replaceAll("");
            out = TAG.matcher(out).replaceAll("");
            out = UNCLOSED_TAG_AT_END.matcher(out).replaceAll("");
            out = SCRIPT_SCHEME.matcher(out).replaceAll("");
        } while (!out.equals(before));
        return out;
    }

    /** Query, path, header and form parameters. */
    @InitBinder
    public void cleanParameters(WebDataBinder binder) {
        binder.registerCustomEditor(String.class, new PropertyEditorSupport() {
            @Override
            public void setAsText(String text) {
                setValue(clean(text));
            }
        });
    }

    /** JSON bodies: Spring Boot adds every Module bean to the application's ObjectMapper. */
    @Bean
    public Module inputSanitizerModule() {
        SimpleModule module = new SimpleModule("InputSanitizer");
        module.addDeserializer(String.class, new CleanString(true));
        return module;
    }

    private static boolean keepRaw(BeanProperty property) {
        return property != null && (property.getAnnotation(RawInput.class) != null
                || property.getName().toLowerCase(Locale.ROOT).contains("password"));
    }

    private static final class CleanString extends StdScalarDeserializer<String> implements ContextualDeserializer {

        private final boolean sanitise;

        CleanString(boolean sanitise) {
            super(String.class);
            this.sanitise = sanitise;
        }

        @Override
        public String deserialize(JsonParser p, DeserializationContext ctxt) throws IOException {
            String value = StringDeserializer.instance.deserialize(p, ctxt);
            return sanitise ? clean(value) : value;
        }

        @Override
        public JsonDeserializer<?> createContextual(DeserializationContext ctxt, BeanProperty property) {
            return new CleanString(!keepRaw(property));
        }
    }
}
