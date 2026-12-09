package com.resume.ats.check.models;

import java.util.List;

import lombok.Data;

@Data
public class SaveScanRequest {

	private String email;
	private String fileName;
	private Double matchPercentage;
	private List<String> totalKeywords;
	private List<String> matchedKeywords;
	private List<String> unmatchedKeywords;
}
