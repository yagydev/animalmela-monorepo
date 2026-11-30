package com.animalmela.modules.auth;

import com.animalmela.modules.auth.entity.OtpRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;
import java.util.UUID;

public interface OtpRequestRepository extends JpaRepository<OtpRequest, UUID> {

    Optional<OtpRequest> findByMobileAndVerifiedFalse(String mobile);

    @Modifying
    @Query("DELETE FROM OtpRequest o WHERE o.mobile = :mobile AND o.verified = false")
    void deleteByMobileAndVerifiedFalse(String mobile);
}
