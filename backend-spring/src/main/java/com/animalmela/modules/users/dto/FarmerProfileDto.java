package com.animalmela.modules.users.dto;

import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public record FarmerProfileDto(
        UUID userId,
        String farmName,
        BigDecimal farmSizeAcres,
        Integer farmingExpYears,
        List<String> crops,
        List<String> livestockTypes,
        @Size(max = 1000) String bio,
        boolean kycVerified,
        // User-level location fields
        String state,
        String district,
        String village
) {}
