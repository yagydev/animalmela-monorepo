package com.animalmela.modules.listings.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "listings")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Listing {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "seller_id", nullable = false)
    private UUID sellerId;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "text")
    private String description;

    @Builder.Default
    @Column(nullable = false, length = 50)
    private String category = "livestock";

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal price;

    @Builder.Default
    @Column(name = "price_negotiable", nullable = false)
    private boolean priceNegotiable = false;

    // Livestock-specific (nullable for other categories)
    @Column(name = "animal_type", length = 50)
    private String animalType;

    @Column(length = 100)
    private String breed;

    @Column(name = "age_months")
    private Integer ageMonths;

    @Column(name = "weight_kg", precision = 8, scale = 2)
    private BigDecimal weightKg;

    @Column(name = "milk_yield_ltr", precision = 6, scale = 2)
    private BigDecimal milkYieldLtr;

    @Column(length = 1)
    private String sex;

    private Boolean pregnant;

    @Column(name = "lactation_no")
    private Integer lactationNo;

    @Builder.Default
    @Column(columnDefinition = "text[]")
    private String[] images = {};

    @Builder.Default
    @Column(columnDefinition = "text[]")
    private String[] tags = {};

    @Column(name = "location_state", length = 100)
    private String locationState;

    @Column(name = "location_district", length = 100)
    private String locationDistrict;

    @Column(name = "location_village", length = 200)
    private String locationVillage;

    @Builder.Default
    @Column(nullable = false, length = 20)
    private String status = "pending";

    @Builder.Default
    @Column(nullable = false)
    private boolean featured = false;

    @Builder.Default
    @Column(name = "view_count", nullable = false)
    private int viewCount = 0;

    @Builder.Default
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
