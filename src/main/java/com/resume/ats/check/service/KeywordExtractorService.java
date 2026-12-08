package com.resume.ats.check.service;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

import org.apache.commons.io.IOUtils;
import org.springframework.stereotype.Service;

import jakarta.annotation.PostConstruct;
import opennlp.tools.postag.POSModel;
import opennlp.tools.postag.POSTaggerME;
import opennlp.tools.tokenize.Tokenizer;
import opennlp.tools.tokenize.TokenizerME;
import opennlp.tools.tokenize.TokenizerModel;

@Service
public class KeywordExtractorService {

	private static final String TOKEN_MODEL_PATH = "/en-token.bin";
	private static final String POS_MODEL_PATH = "/en-pos-maxent.bin";
	private static final String STOPWORDS_PATH = "/stopwords.txt";

	private static Tokenizer tokenizer;
	private static POSTaggerME posTagger;
	private static List<String> stopWords;

	@PostConstruct
	public void init() throws IOException {
		tokenizer = loadTokenizer();
		posTagger = loadPOSTagger();
		stopWords = loadStopWords();
	}

	public Set<String> extractKeywords(String inputText){

		Set<String> keywords = new LinkedHashSet<>();

		// Tokenize input text
		String[] tokens = tokenizeInputText(inputText, tokenizer);

		// Tag parts of speech in input text
		String[] posTags = tagPartsOfSpeech(tokens, posTagger);

		// Extract keywords based on relevant parts of speech
		extractKeywordsFromPartsOfSpeech(tokens, posTags, stopWords, keywords);

		return keywords;
	}

	private Tokenizer loadTokenizer() throws IOException {
		try (InputStream tokenModelIn = openResource(TOKEN_MODEL_PATH)) {
			TokenizerModel tokenModel = new TokenizerModel(tokenModelIn);
			return new TokenizerME(tokenModel);
		}
	}

	private POSTaggerME loadPOSTagger() throws IOException {
		try (InputStream posModelIn = openResource(POS_MODEL_PATH)) {
			POSModel posModel = new POSModel(posModelIn);
			return new POSTaggerME(posModel);
		}
	}

	private List<String> loadStopWords() throws IOException {
		try (InputStream stopWordsIn = openResource(STOPWORDS_PATH)) {
			return IOUtils.readLines(stopWordsIn, StandardCharsets.UTF_8);
		}
	}

	private InputStream openResource(String resource) {
		InputStream inputStream = getClass().getResourceAsStream(resource);
		if (inputStream == null) {
			throw new IllegalStateException("Required classpath resource not found: " + resource);
		}
		return inputStream;
	}

	private String[] tokenizeInputText(String inputText, Tokenizer tokenizer) {
		return tokenizer.tokenize(inputText);
	}

	private String[] tagPartsOfSpeech(String[] tokens, POSTaggerME posTagger) {
		return posTagger.tag(tokens);
	}

	private void extractKeywordsFromPartsOfSpeech(String[] tokens, String[] posTags, List<String> stopWords, Set<String> keywords) {
		for (int i = 0; i < tokens.length; i++) {
			String token = tokens[i];
			String posTag = posTags[i];
			if (posTag.startsWith("N") || posTag.startsWith("J")) {
				// Consider only nouns and adjectives
				if (token.matches(".*\\[.*\\].*")) {
					// Remove any parts-of-speech tags from token
					token = token.replaceAll("\\[.*\\]", "");
				}

				if (token.contains("/")) {
					String[] wordsSplit = token.split("/");
					keywords.addAll(Arrays.asList(wordsSplit));
				} else {
					token = token.replaceAll("[^a-zA-Z0-9]", " ").trim();
					token = token.toLowerCase();
					if (!stopWords.contains(token)) {
						keywords.addAll(Arrays.asList(token.split(" ")));
					}
				}
			}
		}
	}
}
