package com.athleet.core.settings.domain;

import jakarta.validation.constraints.Pattern;

/**
 * An academy's branding colours and font. Null means "as designed". Colours are six-digit hex values only, so a stored
 * value can safely be used in a style sheet.
 */
public record Theme(
        FontFamily fontFamily,
        @Pattern(regexp = HEX, message = HEX_MESSAGE) String pageBackground,
        @Pattern(regexp = HEX, message = HEX_MESSAGE) String pageText,
        @Pattern(regexp = HEX, message = HEX_MESSAGE) String headerBackground,
        @Pattern(regexp = HEX, message = HEX_MESSAGE) String headerText,
        @Pattern(regexp = HEX, message = HEX_MESSAGE) String cardHeaderBackground,
        @Pattern(regexp = HEX, message = HEX_MESSAGE) String cardHeaderText,
        @Pattern(regexp = HEX, message = HEX_MESSAGE) String buttonBackground,
        @Pattern(regexp = HEX, message = HEX_MESSAGE) String buttonText,
        @Pattern(regexp = HEX, message = HEX_MESSAGE) String tabUnderline,
        @Pattern(regexp = HEX, message = HEX_MESSAGE) String navHeaderBackground,
        @Pattern(regexp = HEX, message = HEX_MESSAGE) String navHeaderText,
        @Pattern(regexp = HEX, message = HEX_MESSAGE) String navHeaderMenu,
        @Pattern(regexp = HEX, message = HEX_MESSAGE) String navBackground,
        @Pattern(regexp = HEX, message = HEX_MESSAGE) String registrationBackground,
        @Pattern(regexp = HEX, message = HEX_MESSAGE) String registrationText,
        @Pattern(regexp = HEX, message = HEX_MESSAGE) String registrationHint) {

    private static final String HEX = "^#[0-9A-Fa-f]{6}$";
    private static final String HEX_MESSAGE = "must be a colour such as #2B6CB0";

    /** Everything as designed. */
    public static final Theme DEFAULT = new Theme(null, null, null, null, null, null, null, null, null, null, null, null,
            null, null, null, null, null);
}
