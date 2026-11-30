package com.animalmela.modules.auth;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.Map;

/**
 * Delivers OTP codes over two channels:
 *   1. SMS via Fast2SMS (India-primary, lowest cost)
 *   2. WhatsApp via Twilio (second channel — fallback or explicit request)
 *
 * In OTP_DEV_MODE=true the code is only logged; no external call is made.
 */
@Slf4j
@Service
public class OtpChannelService {

    private static final String OTP_MESSAGE_TEMPLATE =
            "Your AnimalMela OTP is: %s. Valid for 10 minutes. Do not share with anyone.";

    @Value("${otp.dev-mode:true}")
    private boolean devMode;

    @Value("${fast2sms.api-key:}")
    private String fast2smsKey;

    @Value("${fast2sms.url}")
    private String fast2smsUrl;

    @Value("${twilio.account-sid:}")
    private String twilioSid;

    @Value("${twilio.auth-token:}")
    private String twilioToken;

    @Value("${twilio.from-number:}")
    private String twilioFrom;

    @Value("${twilio.whatsapp-from:}")
    private String twilioWhatsappFrom;

    private final RestClient restClient = RestClient.create();

    /**
     * Sends the OTP to the given mobile.
     * Returns the channel actually used ("sms" | "whatsapp" | "dev").
     */
    public String send(String mobile, String otp) {
        String message = String.format(OTP_MESSAGE_TEMPLATE, otp);

        if (devMode) {
            log.info("[OTP-DEV] mobile={} otp={}", mobile, otp);
            return "dev";
        }

        // 1. Try Fast2SMS (SMS)
        if (!fast2smsKey.isBlank()) {
            try {
                sendViaFast2Sms(mobile, message);
                log.info("OTP sent via Fast2SMS to {}", mobile);
                return "sms";
            } catch (Exception e) {
                log.warn("Fast2SMS failed for {}: {}", mobile, e.getMessage());
            }
        }

        // 2. Fallback: Twilio SMS
        if (!twilioSid.isBlank() && !twilioToken.isBlank() && !twilioFrom.isBlank()) {
            try {
                sendViaTwilioSms(mobile, message);
                log.info("OTP sent via Twilio SMS to {}", mobile);
                return "sms";
            } catch (Exception e) {
                log.warn("Twilio SMS failed for {}: {}", mobile, e.getMessage());
            }
        }

        // 3. Last resort: Twilio WhatsApp
        if (!twilioSid.isBlank() && !twilioToken.isBlank() && !twilioWhatsappFrom.isBlank()) {
            try {
                sendViaTwilioWhatsapp(mobile, message);
                log.info("OTP sent via Twilio WhatsApp to {}", mobile);
                return "whatsapp";
            } catch (Exception e) {
                log.warn("Twilio WhatsApp failed for {}: {}", mobile, e.getMessage());
            }
        }

        throw new IllegalStateException("All OTP delivery channels failed for " + mobile);
    }

    /**
     * Sends a WhatsApp OTP explicitly (second-channel re-send).
     */
    public String sendWhatsapp(String mobile, String otp) {
        String message = String.format(OTP_MESSAGE_TEMPLATE, otp);
        if (devMode) {
            log.info("[OTP-DEV/WA] mobile={} otp={}", mobile, otp);
            return "dev";
        }
        sendViaTwilioWhatsapp(mobile, message);
        return "whatsapp";
    }

    // ── Private helpers ───────────────────────────────────────────────────────

    private void sendViaFast2Sms(String mobile, String message) {
        var body = Map.of(
                "route", "q",
                "message", message,
                "language", "english",
                "flash", 0,
                "numbers", mobile
        );
        restClient.post()
                .uri(fast2smsUrl)
                .header("authorization", fast2smsKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .toBodilessEntity();
    }

    private void sendViaTwilioSms(String mobile, String message) {
        String to = mobile.startsWith("+") ? mobile : "+91" + mobile;
        String credentials = twilioSid + ":" + twilioToken;
        String encoded = java.util.Base64.getEncoder().encodeToString(credentials.getBytes());
        String formBody = "To=" + to + "&From=" + twilioFrom + "&Body=" + message;

        restClient.post()
                .uri("https://api.twilio.com/2010-04-01/Accounts/" + twilioSid + "/Messages.json")
                .header(HttpHeaders.AUTHORIZATION, "Basic " + encoded)
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(formBody)
                .retrieve()
                .toBodilessEntity();
    }

    private void sendViaTwilioWhatsapp(String mobile, String message) {
        String to = "whatsapp:+" + (mobile.startsWith("+") ? mobile.substring(1) : "91" + mobile);
        String credentials = twilioSid + ":" + twilioToken;
        String encoded = java.util.Base64.getEncoder().encodeToString(credentials.getBytes());
        String formBody = "To=" + to + "&From=" + twilioWhatsappFrom + "&Body=" + message;

        restClient.post()
                .uri("https://api.twilio.com/2010-04-01/Accounts/" + twilioSid + "/Messages.json")
                .header(HttpHeaders.AUTHORIZATION, "Basic " + encoded)
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(formBody)
                .retrieve()
                .toBodilessEntity();
    }
}
