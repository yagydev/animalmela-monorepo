package com.animalmela.modules.listings;

import com.animalmela.modules.listings.dto.CreateListingDto;
import com.animalmela.modules.listings.dto.ListingResponseDto;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Listing endpoints — first E2E milestone.
 *
 *   POST   /api/listings                       — farmer publishes listing (farmer role)
 *   GET    /api/listings                       — buyer searches (public)
 *   GET    /api/listings/{id}                  — single listing (public)
 *   GET    /api/listings/my                    — farmer's own listings
 *   PATCH  /api/listings/{id}/status           — admin moderation
 */
@RestController
@RequestMapping("/listings")
@RequiredArgsConstructor
public class ListingController {

    private final ListingService service;

    @PostMapping
    @PreAuthorize("hasRole('FARMER')")
    ResponseEntity<ListingResponseDto> create(
            @Valid @RequestBody CreateListingDto dto,
            java.security.Principal principal) {
        UUID sellerId = UUID.fromString(principal.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(sellerId, dto));
    }

    @GetMapping
    ResponseEntity<Page<ListingResponseDto>> search(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String animalType,
            @RequestParam(required = false) String breed,
            @RequestParam(required = false) String state,
            @RequestParam(required = false) String district,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) BigDecimal minMilk,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "12") int size) {

        var params = new ListingSpecification.SearchParams(
                category, animalType, breed, state, district,
                minPrice, maxPrice, minMilk, q, true);
        return ResponseEntity.ok(service.search(params, page, size));
    }

    @GetMapping("/{id}")
    ResponseEntity<ListingResponseDto> get(@PathVariable UUID id) {
        return ResponseEntity.ok(service.get(id));
    }

    @GetMapping("/my")
    @PreAuthorize("isAuthenticated()")
    ResponseEntity<Page<ListingResponseDto>> myListings(
            java.security.Principal principal,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        UUID sellerId = UUID.fromString(principal.getName());
        return ResponseEntity.ok(service.myListings(sellerId, page, size));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    ResponseEntity<ListingResponseDto> setStatus(
            @PathVariable UUID id,
            @RequestParam String status) {
        return ResponseEntity.ok(service.setStatus(id, status));
    }
}
