package com.animalmela.modules.auth.dto;

import java.util.UUID;

public record AuthResponseDto(
        boolean success,
        String accessToken,
        String refreshToken,
        long accessExpiresInMs,
        UserInfo user,
        boolean isNewUser
) {
    public record UserInfo(UUID id, String mobile, String name, String role, boolean isVerified) {}
}
