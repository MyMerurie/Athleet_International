package com.athleet.academy.post.repository;

import com.athleet.academy.post.domain.Post;
import com.athleet.academy.post.domain.PostStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.athleet.core.iam.service.CenterScope;

import java.util.Collection;
import java.util.Optional;
import java.util.UUID;

public interface PostRepository extends JpaRepository<Post, UUID> {

    Optional<Post> findByIdAndOrganizationId(UUID id, UUID organizationId);

    @Query("""
            select p from Post p where p.organizationId = :orgId
              and (:status is null or p.status = :status)
              and (:search is null or lower(p.title) like :search or lower(p.content) like :search)
              and (:#{#scope.all()} = true
                   or p.audienceScope = com.athleet.academy.post.domain.AudienceScope.ACADEMY
                   or (p.audienceScope = com.athleet.academy.post.domain.AudienceScope.CENTER and p.audienceTargetId in :#{#scope.ids()})
                   or (p.audienceScope = com.athleet.academy.post.domain.AudienceScope.BATCH and p.audienceTargetId in :batchIds))
            order by p.postedDate desc, p.createdAt desc
            """)
    Page<Post> search(UUID orgId, PostStatus status, String search, CenterScope scope, Collection<UUID> batchIds, Pageable pageable);
}
