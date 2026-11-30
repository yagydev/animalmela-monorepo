package com.animalmela.modules.users.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "farmer_profiles")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class FarmerProfile {

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @OneToOne(fetch = FetchType.LAZY)
    @MapsId
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "farm_name", length = 255)
    private String farmName;

    @Column(name = "farm_size_acres", precision = 10, scale = 2)
    private BigDecimal farmSizeAcres;

    @Column(name = "farming_exp_years")
    private Integer farmingExpYears;

    @Builder.Default
    @Column(name = "crops", columnDefinition = "text[]")
    private String[] crops = {};

    @Builder.Default
    @Column(name = "livestock_types", columnDefinition = "text[]")
    private String[] livestockTypes = {};

    @Column(columnDefinition = "text")
    private String bio;

    @Column(name = "aadhaar_last4", length = 4)
    private String aadhaarLast4;

    @Builder.Default
    @Column(name = "kyc_verified", nullable = false)
    private boolean kycVerified = false;

    @Builder.Default
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
