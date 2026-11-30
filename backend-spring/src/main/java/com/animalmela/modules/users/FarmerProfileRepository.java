package com.animalmela.modules.users;

import com.animalmela.modules.users.entity.FarmerProfile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface FarmerProfileRepository extends JpaRepository<FarmerProfile, UUID> {}
