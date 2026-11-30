package com.animalmela.modules.users;

import com.animalmela.modules.users.dto.FarmerProfileDto;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/**
 * User endpoints.
 *
 *   GET  /api/users/{id}/farmer-profile   — fetch farmer profile
 *   PUT  /api/users/{id}/farmer-profile   — upsert farmer profile (farmer role only)
 */
@RestController
@RequestMapping("/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    @GetMapping("/{id}/farmer-profile")
    ResponseEntity<FarmerProfileDto> getProfile(@PathVariable UUID id) {
        return ResponseEntity.ok(userService.getFarmerProfile(id));
    }

    @PutMapping("/{id}/farmer-profile")
    @PreAuthorize("authentication.principal == #id")
    ResponseEntity<FarmerProfileDto> upsertProfile(
            @PathVariable UUID id,
            @Valid @RequestBody FarmerProfileDto dto) {
        return ResponseEntity.ok(userService.upsertFarmerProfile(id, dto));
    }
}
