package com.animalmela.modules.enquiries;

import com.animalmela.modules.enquiries.dto.CreateEnquiryDto;
import com.animalmela.modules.enquiries.entity.Enquiry;
import com.animalmela.modules.listings.ListingRepository;
import com.animalmela.modules.listings.entity.Listing;
import com.animalmela.shared.exception.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class EnquiryService {

    private final EnquiryRepository enquiryRepo;
    private final ListingRepository listingRepo;

    private static final List<String> VALID_BUY_WITHIN = List.of("15d", "30d", "later");
    private static final List<String> VALID_SOURCES = List.of("web", "whatsapp", "mela", "referral", "social", "vet");

    @Transactional
    public Enquiry create(UUID buyerId, CreateEnquiryDto dto) {
        Listing listing = listingRepo.findById(dto.listingId())
                .filter(l -> "approved".equals(l.getStatus()))
                .orElseThrow(() -> ApiException.notFound("Listing not found or not yet approved."));

        String buyWithin = dto.buyWithin() != null && VALID_BUY_WITHIN.contains(dto.buyWithin())
                ? dto.buyWithin() : null;
        String source = dto.source() != null && VALID_SOURCES.contains(dto.source())
                ? dto.source() : "web";

        return enquiryRepo.save(Enquiry.builder()
                .listingId(listing.getId())
                .sellerId(listing.getSellerId())
                .buyerId(buyerId)
                .buyerName(dto.buyerName())
                .buyerPhone(dto.buyerPhone())
                .message(dto.message())
                .buyWithin(buyWithin)
                .source(source)
                .status("new")
                .build());
    }

    @Transactional(readOnly = true)
    public Page<Enquiry> forSeller(UUID sellerId, int page, int size) {
        return enquiryRepo.findBySellerIdOrderByCreatedAtDesc(
                sellerId, PageRequest.of(Math.max(0, page - 1), Math.min(size, 50)));
    }

    @Transactional(readOnly = true)
    public Page<Enquiry> forBuyer(UUID buyerId, int page, int size) {
        return enquiryRepo.findByBuyerIdOrderByCreatedAtDesc(
                buyerId, PageRequest.of(Math.max(0, page - 1), Math.min(size, 50)));
    }

    @Transactional
    public Enquiry updateStatus(UUID enquiryId, UUID callerId, String newStatus) {
        Enquiry e = enquiryRepo.findById(enquiryId)
                .orElseThrow(() -> ApiException.notFound("Enquiry not found."));
        if (!e.getSellerId().equals(callerId)) {
            throw ApiException.forbidden("Only the seller can update enquiry status.");
        }
        if (!List.of("new", "contacted", "closed").contains(newStatus)) {
            throw ApiException.badRequest("Invalid status.");
        }
        e.setStatus(newStatus);
        return enquiryRepo.save(e);
    }
}
