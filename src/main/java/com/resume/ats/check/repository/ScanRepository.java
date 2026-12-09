package com.resume.ats.check.repository;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.resume.ats.check.models.Scan;
import com.resume.ats.check.models.User;

public interface ScanRepository extends JpaRepository<Scan, UUID> {

	List<Scan> findByUserOrderByCreatedAtDesc(User user);
}
