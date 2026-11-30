package com.animalmela.modules.auth;

import com.animalmela.modules.auth.dto.AuthResponseDto;
import com.animalmela.modules.auth.dto.OtpRequestDto;
import com.animalmela.modules.auth.dto.OtpVerifyDto;
import com.animalmela.modules.auth.entity.OtpRequest;
import com.animalmela.modules.users.UserRepository;
import com.animalmela.modules.users.entity.User;
import com.animalmela.shared.exception.ApiException;
import com.animalmela.shared.security.JwtTokenProvider;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final OtpRequestRepository otpRepo;
    private final UserRepository userRepo;
    private final OtpChannelService channelService;
    private final PasswordEncoder encoder;
    private final JwtTokenProvider jwt;

    @Value("${otp.expiry-minutes:10}")
    private int otpExpiryMinutes;

    @Value("${otp.max-attempts:3}")
    private int maxAttempts;

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    // ── Send OTP ──────────────────────────────────────────────────────────────

    @Transactional
    public String sendOtp(OtpRequestDto dto) {
        String mobile = dto.mobile();
        String otp = generateOtp();

        // Remove any existing unverified OTP for this number (one at a time)
        otpRepo.deleteByMobileAndVerifiedFalse(mobile);

        String channel = dto.channelOrDefault();
        String actualChannel = channelService.send(mobile, otp);

        OtpRequest request = OtpRequest.builder()
                .mobile(mobile)
                .otpHash(encoder.encode(otp))
                .channel(actualChannel.equals("dev") ? channel : actualChannel)
                .expiresAt(Instant.now().plus(otpExpiryMinutes, ChronoUnit.MINUTES))
                .build();
        otpRepo.save(request);

        return actualChannel;
    }

    @Transactional
    public String resendWhatsapp(OtpRequestDto dto) {
        // Invalidate existing, send fresh OTP over WhatsApp
        String mobile = dto.mobile();
        String otp = generateOtp();
        otpRepo.deleteByMobileAndVerifiedFalse(mobile);

        String actualChannel = channelService.sendWhatsapp(mobile, otp);

        OtpRequest request = OtpRequest.builder()
                .mobile(mobile)
                .otpHash(encoder.encode(otp))
                .channel(actualChannel.equals("dev") ? "whatsapp" : actualChannel)
                .expiresAt(Instant.now().plus(otpExpiryMinutes, ChronoUnit.MINUTES))
                .build();
        otpRepo.save(request);
        return actualChannel;
    }

    // ── Verify OTP ────────────────────────────────────────────────────────────

    @Transactional
    public AuthResponseDto verifyOtp(OtpVerifyDto dto) {
        OtpRequest record = otpRepo.findByMobileAndVerifiedFalse(dto.mobile())
                .orElseThrow(() -> ApiException.badRequest("No pending OTP for this number. Please request a new one."));

        if (Instant.now().isAfter(record.getExpiresAt())) {
            otpRepo.delete(record);
            throw ApiException.badRequest("OTP has expired. Please request a new one.");
        }

        if (record.getAttemptCount() >= maxAttempts) {
            otpRepo.delete(record);
            throw ApiException.tooManyRequests("Too many failed attempts. Please request a new OTP.");
        }

        if (!encoder.matches(dto.otp(), record.getOtpHash())) {
            record.setAttemptCount(record.getAttemptCount() + 1);
            otpRepo.save(record);
            int remaining = maxAttempts - record.getAttemptCount();
            throw ApiException.badRequest("Invalid OTP. " + remaining + " attempt(s) remaining.");
        }

        // ✓ OTP valid — mark as verified and remove
        record.setVerified(true);
        otpRepo.delete(record);

        // Find or create user (one identity per mobile)
        boolean isNew = !userRepo.existsByMobile(dto.mobile());
        User user = userRepo.findByMobile(dto.mobile()).orElseGet(() -> {
            if (dto.name() == null || dto.name().isBlank()) {
                throw ApiException.badRequest("name is required for new user registration.");
            }
            String role = ("farmer".equalsIgnoreCase(dto.role())) ? "farmer" : "buyer";
            return userRepo.save(User.builder()
                    .mobile(dto.mobile())
                    .name(dto.name().strip())
                    .role(role)
                    .isVerified(true)
                    .build());
        });

        if (!user.isVerified()) {
            user.setVerified(true);
            user = userRepo.save(user);
        }

        String access  = jwt.generateAccessToken(user.getId(), user.getMobile(), user.getRole());
        String refresh = jwt.generateRefreshToken(user.getId(), user.getMobile(), user.getRole());

        return new AuthResponseDto(
                true, access, refresh, jwt.getAccessExpiryMs(),
                new AuthResponseDto.UserInfo(user.getId(), user.getMobile(), user.getName(),
                        user.getRole(), user.isVerified()),
                isNew
        );
    }

    // ── Refresh ───────────────────────────────────────────────────────────────

    public AuthResponseDto refresh(String refreshToken) {
        try {
            var claims = jwt.parseToken(refreshToken);
            if (jwt.isAccessToken(claims)) {
                throw ApiException.badRequest("Not a refresh token.");
            }
            User user = userRepo.findById(jwt.getUserId(claims))
                    .orElseThrow(() -> ApiException.notFound("User not found."));

            String access  = jwt.generateAccessToken(user.getId(), user.getMobile(), user.getRole());
            String newRefresh = jwt.generateRefreshToken(user.getId(), user.getMobile(), user.getRole());
            return new AuthResponseDto(true, access, newRefresh, jwt.getAccessExpiryMs(),
                    new AuthResponseDto.UserInfo(user.getId(), user.getMobile(), user.getName(),
                            user.getRole(), user.isVerified()),
                    false);
        } catch (io.jsonwebtoken.JwtException e) {
            throw ApiException.badRequest("Invalid or expired refresh token.");
        }
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private String generateOtp() {
        return String.format("%06d", SECURE_RANDOM.nextInt(1_000_000));
    }
}
