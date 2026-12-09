package com.resume.ats.check.service;

import java.util.ArrayList;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.resume.ats.check.models.SaveScanRequest;
import com.resume.ats.check.models.Scan;
import com.resume.ats.check.models.User;
import com.resume.ats.check.repository.ScanRepository;
import com.resume.ats.check.repository.UserRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class ScanService {

	private final UserRepository userRepository;
	private final ScanRepository scanRepository;

	@Transactional
	public Scan saveScan(SaveScanRequest request) {

		if (request.getEmail() == null || request.getEmail().isBlank()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "email is required");
		}

		User user = userRepository.findByEmail(request.getEmail()).orElseGet(() -> {
			User created = new User();
			created.setEmail(request.getEmail());
			return userRepository.save(created);
		});

		Scan scan = new Scan();
		scan.setUser(user);
		scan.setFileName(request.getFileName());
		scan.setMatchPercentage(request.getMatchPercentage());
		scan.setTotalKeywords(copyOf(request.getTotalKeywords()));
		scan.setMatchedKeywords(copyOf(request.getMatchedKeywords()));
		scan.setUnmatchedKeywords(copyOf(request.getUnmatchedKeywords()));

		return scanRepository.save(scan);
	}

	@Transactional(readOnly = true)
	public List<Scan> history(String email) {
		if (email == null || email.isBlank()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "email is required");
		}
		return userRepository.findByEmail(email)
				.map(scanRepository::findByUserOrderByCreatedAtDesc)
				.orElseGet(List::of);
	}

	private static List<String> copyOf(List<String> values) {
		return values == null ? new ArrayList<>() : new ArrayList<>(values);
	}
}
