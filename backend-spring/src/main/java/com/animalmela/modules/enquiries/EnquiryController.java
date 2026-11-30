package com.animalmela.modules.enquiries;

import com.animalmela.modules.enquiries.dto.CreateEnquiryDto;
import com.animalmela.modules.enquiries.entity.Enquiry;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.UUID;

/**
 * Enquiry (lead) endpoints.
 *
 *   POST  /api/enquiries                    — buyer submits interest
 *   GET   /api/enquiries/seller             — seller's incoming enquiries
 *   GET   /api/enquiries/buyer              — buyer's submitted enquiries
 *   PATCH /api/enquiries/{id}/status        — seller updates status (contacted/closed)
 */
@RestController
@RequestMapping("/enquiries")
@RequiredArgsConstructor
public class EnquiryController {

    private final EnquiryService service;

    @PostMapping
    @PreAuthorize("isAuthenticated()")
    ResponseEntity<Enquiry> create(@Valid @RequestBody CreateEnquiryDto dto, Principal principal) {
        UUID buyerId = UUID.fromString(principal.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(buyerId, dto));
    }

    @GetMapping("/seller")
    @PreAuthorize("hasRole('FARMER')")
    ResponseEntity<Page<Enquiry>> forSeller(
            Principal principal,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(service.forSeller(UUID.fromString(principal.getName()), page, size));
    }

    @GetMapping("/buyer")
    @PreAuthorize("isAuthenticated()")
    ResponseEntity<Page<Enquiry>> forBuyer(
            Principal principal,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(service.forBuyer(UUID.fromString(principal.getName()), page, size));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasRole('FARMER')")
    ResponseEntity<Enquiry> updateStatus(
            @PathVariable UUID id,
            @RequestParam String status,
            Principal principal) {
        return ResponseEntity.ok(service.updateStatus(id, UUID.fromString(principal.getName()), status));
    }
}
