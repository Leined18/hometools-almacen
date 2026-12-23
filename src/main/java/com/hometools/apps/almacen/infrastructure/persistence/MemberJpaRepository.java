package com.hometools.apps.almacen.infrastructure.persistence;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface MemberJpaRepository extends JpaRepository<MemberJpaEntity, UUID> {

    List<MemberJpaEntity> findByUserId(String userId);

    Optional<MemberJpaEntity> findBySpaceIdAndUserId(UUID spaceId, String userId);

    List<MemberJpaEntity> findBySpaceIdOrderByJoinedAt(UUID spaceId);
}
