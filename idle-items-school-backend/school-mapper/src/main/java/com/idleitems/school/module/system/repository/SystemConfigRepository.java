package com.idleitems.school.module.system.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import com.idleitems.school.module.system.entity.SystemConfig;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface SystemConfigRepository extends JpaRepository<SystemConfig, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<SystemConfig> findLockedByConfigKey(String configKey);

    Optional<SystemConfig> findByConfigKey(String configKey);
}
