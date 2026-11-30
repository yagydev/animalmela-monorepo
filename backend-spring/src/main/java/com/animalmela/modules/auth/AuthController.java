package com.animalmela.modules.auth;

import com.animalmela.modules.auth.dto.AuthResponseDto;
import com.animalmela.modules.auth.dto.OtpRequestDto;
import com.animalmela.modules.auth.dto.OtpVerifyDto;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Authentication endpoints — OTP-first, one identity per mobile.
 *
 *   POST /api/auth/otp/request         — send OTP (SMS default, ?channel=whatsapp for WA)
 *   POST /api/auth/otp/resend-whatsapp — explicitly re-send over WhatsApp
 *   POST /api/auth/otp/verify          — verify OTP → JWT
 *   POST /api/auth/refresh             — exchange refresh token for new pair
 */
@RestController
@RequestMapping("/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/otp/request")
    ResponseEntity<Map<String, Object>> request(@Valid @RequestBody OtpRequestDto dto) {
        String channel = authService.sendOtp(dto);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "OTP sent",
                "channel", channel
        ));
    }

    @PostMapping("/otp/resend-whatsapp")
    ResponseEntity<Map<String, Object>> resendWhatsapp(@Valid @RequestBody OtpRequestDto dto) {
        String channel = authService.resendWhatsapp(dto);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "OTP sent via WhatsApp",
                "channel", channel
        ));
    }

    @PostMapping("/otp/verify")
    ResponseEntity<AuthResponseDto> verify(@Valid @RequestBody OtpVerifyDto dto) {
        return ResponseEntity.ok(authService.verifyOtp(dto));
    }

    @PostMapping("/refresh")
    ResponseEntity<AuthResponseDto> refresh(@RequestBody Map<String, String> body) {
        String token = body.get("refreshToken");
        if (token == null || token.isBlank()) {
            return ResponseEntity.badRequest().build();
        }
        return ResponseEntity.ok(authService.refresh(token));
    }
}
