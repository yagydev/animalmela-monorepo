package com.animalmela.modules.listings.dto;

import com.animalmela.modules.listings.entity.Listing;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

public record ListingResponseDto(
        UUID id,
        UUID sellerId,
        String title,
        String description,
        String category,
        BigDecimal price,
        boolean priceNegotiable,
        String animalType,
        String breed,
        Integer ageMonths,
        BigDecimal weightKg,
        BigDecimal milkYieldLtr,
        String sex,
        Boolean pregnant,
        Integer lactationNo,
        List<String> images,
        List<String> tags,
        String locationState,
        String locationDistrict,
        String locationVillage,
        String status,
        boolean featured,
        int viewCount,
        Instant createdAt
) {
    public static ListingResponseDto from(Listing l) {
        return new ListingResponseDto(
                l.getId(), l.getSellerId(), l.getTitle(), l.getDescription(),
                l.getCategory(), l.getPrice(), l.isPriceNegotiable(),
                l.getAnimalType(), l.getBreed(), l.getAgeMonths(),
                l.getWeightKg(), l.getMilkYieldLtr(), l.getSex(),
                l.getPregnant(), l.getLactationNo(),
                l.getImages() != null ? Arrays.asList(l.getImages()) : List.of(),
                l.getTags()   != null ? Arrays.asList(l.getTags())   : List.of(),
                l.getLocationState(), l.getLocationDistrict(), l.getLocationVillage(),
                l.getStatus(), l.isFeatured(), l.getViewCount(), l.getCreatedAt()
        );
    }
}
