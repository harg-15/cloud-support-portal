package com.compweb.support_portal.common.validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import java.lang.annotation.*;

@Documented
@Constraint(validatedBy = EmailListValidator.class)   // which class does the checking
@Target({ElementType.FIELD, ElementType.PARAMETER})
@Retention(RetentionPolicy.RUNTIME)                    // keep it available while the app runs
public @interface ValidEmailList {
    String message() default "must be up to {max} valid email addresses separated by commas";
    int max() default 5;
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}
