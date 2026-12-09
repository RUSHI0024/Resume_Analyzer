package com.resume.ats.check;

import java.util.TimeZone;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;


@SpringBootApplication
public class AtsCheckerApplication {

	public static void main(String[] args) {
		// PgJDBC sends the JVM zone in its startup packet; PostgreSQL rejects legacy ids
		// such as Asia/Calcutta, so pin UTC instead of depending on the host machine.
		TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
		SpringApplication.run(AtsCheckerApplication.class, args);
	}

}
