package com.animalmela.modules.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record OtpRequestDto(
        @NotBlank
        @Pattern(regexp = "^[6-9]\\d{9}$", message = "Must be a valid 10-digit Indian mobile number")
        String mobile,

        /** "sms" (default) or "whatsapp" */
        String channel
) {
    public String channelOrDefault() {
        return (channel != null && channel.equals("whatsapp")) ? "whatsapp" : "sms";
    }
}
