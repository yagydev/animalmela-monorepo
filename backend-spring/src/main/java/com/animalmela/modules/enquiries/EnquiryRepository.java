package com.animalmela.modules.enquiries;

import com.animalmela.modules.enquiries.entity.Enquiry;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface EnquiryRepository extends JpaRepository<Enquiry, UUID> {
    Page<Enquiry> findBySellerIdOrderByCreatedAtDesc(UUID sellerId, Pageable pageable);
    Page<Enquiry> findByBuyerIdOrderByCreatedAtDesc(UUID buyerId, Pageable pageable);
    Page<Enquiry> findByListingIdOrderByCreatedAtDesc(UUID listingId, Pageable pageable);
}
