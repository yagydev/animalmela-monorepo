package com.animalmela.modules.listings;

import com.animalmela.modules.listings.dto.CreateListingDto;
import com.animalmela.modules.listings.dto.ListingResponseDto;
import com.animalmela.modules.listings.entity.Listing;
import com.animalmela.shared.exception.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ListingService {

    private final ListingRepository repo;

    private static final List<String> VALID_CATEGORIES  = List.of("livestock", "produce", "equipment");
    private static final List<String> VALID_ANIMAL_TYPES = List.of("cow", "buffalo", "goat", "sheep", "poultry", "other");

    // ── Farmer: publish listing ───────────────────────────────────────────────

    @Transactional
    public ListingResponseDto create(UUID sellerId, CreateListingDto dto) {
        if (!VALID_CATEGORIES.contains(dto.category())) {
            throw ApiException.badRequest("Invalid category. Must be one of: " + VALID_CATEGORIES);
        }
        if ("livestock".equals(dto.category()) && dto.animalType() != null
                && !VALID_ANIMAL_TYPES.contains(dto.animalType().toLowerCase())) {
            throw ApiException.badRequest("Invalid animalType. Must be one of: " + VALID_ANIMAL_TYPES);
        }

        Listing listing = Listing.builder()
                .sellerId(sellerId)
                .title(dto.title())
                .description(dto.description())
                .category(dto.category())
                .price(dto.price())
                .priceNegotiable(Boolean.TRUE.equals(dto.priceNegotiable()))
                .animalType(dto.animalType() != null ? dto.animalType().toLowerCase() : null)
                .breed(dto.breed())
                .ageMonths(dto.ageMonths())
                .weightKg(dto.weightKg())
                .milkYieldLtr(dto.milkYieldLtr())
                .sex(dto.sex())
                .pregnant(dto.pregnant())
                .lactationNo(dto.lactationNo())
                .images(dto.images().toArray(String[]::new))
                .tags(dto.tags() != null ? dto.tags().toArray(String[]::new) : new String[]{})
                .locationState(dto.locationState())
                .locationDistrict(dto.locationDistrict())
                .locationVillage(dto.locationVillage())
                .status("pending")
                .featured(false)
                .build();

        return ListingResponseDto.from(repo.save(listing));
    }

    // ── Buyer: search listings ────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public Page<ListingResponseDto> search(ListingSpecification.SearchParams params, int page, int size) {
        int safePage = Math.max(0, page - 1);
        int safeSize = Math.min(size, 48);
        Sort sort = Sort.by(Sort.Direction.DESC, "featured").and(Sort.by(Sort.Direction.DESC, "createdAt"));
        var pageable = PageRequest.of(safePage, safeSize, sort);
        return repo.findAll(ListingSpecification.fromSearch(params), pageable)
                .map(ListingResponseDto::from);
    }

    // ── Single listing ────────────────────────────────────────────────────────

    @Transactional
    public ListingResponseDto get(UUID id) {
        Listing listing = repo.findById(id)
                .orElseThrow(() -> ApiException.notFound("Listing not found."));
        if ("approved".equals(listing.getStatus())) {
            repo.incrementViewCount(id);
        }
        return ListingResponseDto.from(listing);
    }

    // ── Farmer: own listings ──────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public Page<ListingResponseDto> myListings(UUID sellerId, int page, int size) {
        var pageable = PageRequest.of(Math.max(0, page - 1), Math.min(size, 50),
                Sort.by(Sort.Direction.DESC, "createdAt"));
        return repo.findBySellerIdAndStatusIn(sellerId,
                List.of("pending", "approved", "rejected", "archived"), pageable)
                .map(ListingResponseDto::from);
    }

    // ── Admin: approve / reject ───────────────────────────────────────────────

    @Transactional
    public ListingResponseDto setStatus(UUID listingId, String newStatus) {
        if (!List.of("approved", "rejected", "archived").contains(newStatus)) {
            throw ApiException.badRequest("Invalid status.");
        }
        Listing listing = repo.findById(listingId)
                .orElseThrow(() -> ApiException.notFound("Listing not found."));
        listing.setStatus(newStatus);
        return ListingResponseDto.from(repo.save(listing));
    }
}
