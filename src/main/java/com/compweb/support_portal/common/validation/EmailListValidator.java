package com.compweb.support_portal.common.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import java.util.regex.Pattern;

public class EmailListValidator implements ConstraintValidator<ValidEmailList, String> {

    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");
    private int max;

    @Override
    public void initialize(ValidEmailList annotation) {
        this.max = annotation.max();
    }

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
        if (value == null || value.isBlank()) {
            return true;                       // CC is optional
        }
        String[] parts = value.split(",");
        if (parts.length == 0 || parts.length > max) {   // length is 0 for input like ","
            return false;
        }
        for (String part : parts) {
            if (!EMAIL.matcher(part.trim()).matches()) {
                return false;
            }
        }
        return true;
    }
}
