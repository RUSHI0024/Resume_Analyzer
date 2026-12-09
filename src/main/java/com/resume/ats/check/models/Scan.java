package com.resume.ats.check.models;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.hibernate.annotations.CreationTimestamp;

import com.fasterxml.jackson.annotation.JsonIgnore;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Data;

@Data
@Entity
@Table(name = "scans")
public class Scan {

	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	private UUID id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "user_id", nullable = false)
	@JsonIgnore // keeps the response flat and avoids serialising the lazy relation
	private User user;

	private String fileName;

	private Double matchPercentage;

	@ElementCollection
	@CollectionTable(name = "scan_total_keywords", joinColumns = @JoinColumn(name = "scan_id"))
	@Column(name = "keyword")
	private List<String> totalKeywords = new ArrayList<>();

	@ElementCollection
	@CollectionTable(name = "scan_matched_keywords", joinColumns = @JoinColumn(name = "scan_id"))
	@Column(name = "keyword")
	private List<String> matchedKeywords = new ArrayList<>();

	@ElementCollection
	@CollectionTable(name = "scan_unmatched_keywords", joinColumns = @JoinColumn(name = "scan_id"))
	@Column(name = "keyword")
	private List<String> unmatchedKeywords = new ArrayList<>();

	@CreationTimestamp
	@Column(nullable = false, updatable = false)
	private Instant createdAt;
}
