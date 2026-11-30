package com.animalmela.modules.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record OtpVerifyDto(
        @NotBlank
        @Pattern(regexp = "^[6-9]\\d{9}$", message = "Must be a valid 10-digit Indian mobile number")
        String mobile,

        @NotBlank @Size(min = 6, max = 6, message = "OTP must be exactly 6 digits")
        @Pattern(regexp = "^\\d{6}$", message = "OTP must be numeric")
        String otp,

        /** Provided by new users on first registration */
        String name,

        /** "farmer" | "buyer" — only used when creating a new account */
        String role
) {}
