package com.animalmela.modules.enquiries.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record CreateEnquiryDto(
        @NotNull UUID listingId,

        @NotBlank @Size(max = 120) String buyerName,

        @NotBlank @Pattern(regexp = "^[6-9]\\d{9}$", message = "Must be a valid 10-digit Indian mobile")
        String buyerPhone,

        @Size(max = 2000) String message,

        /** "15d" | "30d" | "later" */
        String buyWithin,

        /** "web" | "whatsapp" | "mela" | "referral" | "social" | "vet" */
        String source
) {}
