package com.animalmela.modules.listings.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;

public record CreateListingDto(
        @NotBlank @Size(max = 200) String title,
        @Size(max = 2000) String description,

        @NotNull String category,       // livestock | produce | equipment

        @NotNull @DecimalMin("0") BigDecimal price,
        Boolean priceNegotiable,

        // Livestock fields (required when category=livestock)
        String animalType,
        String breed,
        Integer ageMonths,
        BigDecimal weightKg,
        BigDecimal milkYieldLtr,
        String sex,
        Boolean pregnant,
        Integer lactationNo,

        @NotEmpty List<@NotBlank String> images,
        List<String> tags,

        String locationState,
        String locationDistrict,
        String locationVillage
) {}
