package com.resume.ats.check.controller;

import java.io.IOException;
import java.util.List;

import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.resume.ats.check.models.ATSDetail;
import com.resume.ats.check.models.SaveScanRequest;
import com.resume.ats.check.models.Scan;
import com.resume.ats.check.service.AtsCheckerService;
import com.resume.ats.check.service.ScanService;

import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
public class AtsCheckerController {
    
    private final AtsCheckerService atsCheckerService;
    private final ScanService scanService;
    
    @CrossOrigin(origins = "*") // TODO: restrict to the deployed frontend origin before production
    @PostMapping("/check-resume")
    public ATSDetail generateAtsDetails(@RequestParam("file") MultipartFile file, @RequestParam("desc") String desc) throws IOException {
        
        return atsCheckerService.generateAtsDetails(file, desc);
    }

    @CrossOrigin(origins = "*")
    @PostMapping("/save-scan")
    public Scan saveScan(@RequestBody SaveScanRequest request) {

        return scanService.saveScan(request);
    }

    @CrossOrigin(origins = "*")
    @GetMapping("/history")
    public List<Scan> history(@RequestParam("email") String email) {

        return scanService.history(email);
    }
}