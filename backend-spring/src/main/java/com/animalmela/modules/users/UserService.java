package com.animalmela.modules.users;

import com.animalmela.modules.users.dto.FarmerProfileDto;
import com.animalmela.modules.users.entity.FarmerProfile;
import com.animalmela.modules.users.entity.User;
import com.animalmela.shared.exception.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepo;
    private final FarmerProfileRepository profileRepo;

    public User getUser(UUID id) {
        return userRepo.findById(id).orElseThrow(() -> ApiException.notFound("User not found."));
    }

    @Transactional
    public FarmerProfileDto upsertFarmerProfile(UUID callerId, FarmerProfileDto dto) {
        User user = getUser(callerId);
        if (!"farmer".equals(user.getRole())) {
            throw ApiException.forbidden("Only farmers can maintain a farmer profile.");
        }

        // Update user-level location
        if (dto.state()    != null) user.setState(dto.state());
        if (dto.district() != null) user.setDistrict(dto.district());
        if (dto.village()  != null) user.setVillage(dto.village());
        userRepo.save(user);

        FarmerProfile profile = profileRepo.findById(callerId).orElseGet(() -> {
            FarmerProfile p = new FarmerProfile();
            p.setUser(user);
            return p;
        });

        if (dto.farmName()         != null) profile.setFarmName(dto.farmName());
        if (dto.farmSizeAcres()    != null) profile.setFarmSizeAcres(dto.farmSizeAcres());
        if (dto.farmingExpYears()  != null) profile.setFarmingExpYears(dto.farmingExpYears());
        if (dto.crops()            != null) profile.setCrops(dto.crops().toArray(String[]::new));
        if (dto.livestockTypes()   != null) profile.setLivestockTypes(dto.livestockTypes().toArray(String[]::new));
        if (dto.bio()              != null) profile.setBio(dto.bio());

        FarmerProfile saved = profileRepo.save(profile);
        return toDto(saved, user);
    }

    public FarmerProfileDto getFarmerProfile(UUID userId) {
        User user = getUser(userId);
        FarmerProfile profile = profileRepo.findById(userId)
                .orElseThrow(() -> ApiException.notFound("Farmer profile not found."));
        return toDto(profile, user);
    }

    private FarmerProfileDto toDto(FarmerProfile p, User u) {
        return new FarmerProfileDto(
                u.getId(), p.getFarmName(), p.getFarmSizeAcres(), p.getFarmingExpYears(),
                p.getCrops() != null  ? java.util.Arrays.asList(p.getCrops()) : java.util.List.of(),
                p.getLivestockTypes() != null ? java.util.Arrays.asList(p.getLivestockTypes()) : java.util.List.of(),
                p.getBio(), p.isKycVerified(),
                u.getState(), u.getDistrict(), u.getVillage()
        );
    }
}
