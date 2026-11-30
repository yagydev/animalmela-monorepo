package com.animalmela.modules.listings;

import com.animalmela.modules.listings.entity.Listing;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/** JPA Specification for buyer search — compose search predicates dynamically. */
public class ListingSpecification {

    public record SearchParams(
            String category,
            String animalType,
            String breed,
            String state,
            String district,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            BigDecimal minMilk,
            String q,            // full-text search on title/description
            boolean approvedOnly
    ) {}

    public static Specification<Listing> fromSearch(SearchParams p) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (p.approvedOnly()) {
                predicates.add(cb.equal(root.get("status"), "approved"));
            }
            if (p.category() != null && !p.category().isBlank()) {
                predicates.add(cb.equal(root.get("category"), p.category()));
            }
            if (p.animalType() != null && !p.animalType().isBlank()) {
                predicates.add(cb.equal(cb.lower(root.get("animalType")), p.animalType().toLowerCase()));
            }
            if (p.breed() != null && !p.breed().isBlank()) {
                predicates.add(cb.like(cb.lower(root.get("breed")),
                        "%" + p.breed().toLowerCase() + "%"));
            }
            if (p.state() != null && !p.state().isBlank()) {
                predicates.add(cb.like(cb.lower(root.get("locationState")),
                        "%" + p.state().toLowerCase() + "%"));
            }
            if (p.district() != null && !p.district().isBlank()) {
                predicates.add(cb.like(cb.lower(root.get("locationDistrict")),
                        "%" + p.district().toLowerCase() + "%"));
            }
            if (p.minPrice() != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("price"), p.minPrice()));
            }
            if (p.maxPrice() != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("price"), p.maxPrice()));
            }
            if (p.minMilk() != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("milkYieldLtr"), p.minMilk()));
            }
            if (p.q() != null && !p.q().isBlank()) {
                String like = "%" + p.q().toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), like),
                        cb.like(cb.lower(root.get("description")), like)
                ));
            }

            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }
}
