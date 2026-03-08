import axios from "axios";
import { JSDOM } from "jsdom";
import puppeteer from 'puppeteer';

export const textProcessor = async (data) => {
  const { url } = data;
  if (!url) throw new Error("URL is missing for analyze_text job");

  try {
    let textContent = "";
    
    try {
      // 1. Try fetching the raw page content quickly with Axios
      const res = await axios.get(url, {
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 TaskFlow Bot v1.0" }
      });

      // 2. Parse HTML to extract only the visible text content
      const dom = new JSDOM(res.data);
      const document = dom.window.document;
      
      // Remove scripts and styles for accurate text extraction
      document.querySelectorAll('script, style').forEach(el => el.remove());
      textContent = document.body.textContent || "";
    } catch (axiosError) {
      console.log(`Axios failed for ${url}, falling back to Puppeteer...`);
      // Fallback: Use headless browser for sites blocking plain HTTP clients (e.g. Cloudflare)
      const browser = await puppeteer.launch({
        headless: "new",
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      });
      try {
        const page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
        
        textContent = await page.evaluate(() => {
          document.querySelectorAll('script, style').forEach(el => el.remove());
          return document.body.textContent || "";
        });
      } finally {
        await browser.close();
      }
    }
    
    if (!textContent) {
      throw new Error("Could not extract any text from the URL");
    }

    // 3. Perform text analysis
    // Clean up extra whitespaces and newlines
    const cleanText = textContent.replace(/\s+/g, ' ').trim();
    
    // Calculate simple stats
    const charCount = cleanText.length;
    const words = cleanText.split(' ').filter(word => word.length > 0);
    const wordCount = words.length;

    // Calculate advanced stats
    const sentences = cleanText.split(/[.!?]+/).filter(s => s.trim().length > 0);
    const sentenceCount = sentences.length;
    const avgWordsPerSentence = sentenceCount > 0 ? parseFloat((wordCount / sentenceCount).toFixed(1)) : 0;
    
    // Average reading speed is ~200 words per minute
    const readingTimeMinutes = Math.ceil(wordCount / 200);

    // Find top 5 most common words (basic frequency map)
    const frequency = {};
    const stopWords = ['that', 'this', 'with', 'from', 'have', 'they', 'what', 'would', 'your', 'were', 'when', 'will', 'there']; // Ignore common filler text
    
    // Very basic Sentiment Analysis lists
    const positiveWords = ['good', 'great', 'awesome', 'excellent', 'amazing', 'best', 'happy', 'love', 'success', 'beautiful', 'perfect', 'win', 'intelligent'];
    const negativeWords = ['bad', 'terrible', 'awful', 'worst', 'sad', 'hate', 'fail', 'stupid', 'ugly', 'loss', 'error', 'wrong', 'death'];
    
    let positiveCount = 0;
    let negativeCount = 0;

    words.forEach(word => {
      const w = word.toLowerCase().replace(/[^a-z0-9]/g, '');
      
      // Sentiment Tracker
      if (positiveWords.includes(w)) positiveCount++;
      if (negativeWords.includes(w)) negativeCount++;

      // Frequency Tracker
      if (w.length > 3 && !stopWords.includes(w)) { // ignore very short words/stopwords
        frequency[w] = (frequency[w] || 0) + 1;
      }
    });

    const topWords = Object.entries(frequency)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([word, count]) => ({ word, count }));

    // Determine Overall Sentiment
    let sentiment = "Neutral \uD83D\uDE10";
    if (positiveCount > negativeCount * 1.5) sentiment = "Positive \uD83D\uDE0A";
    else if (negativeCount > positiveCount * 1.5) sentiment = "Negative \uD83D\uDE22";

    // Estimate Reading Complexity (Simple heuristic based on word lengths)
    const longWordsCount = words.filter(w => w.length > 8).length;
    const complexityRatio = wordCount > 0 ? (longWordsCount / wordCount) * 100 : 0;
    
    let readingLevel = "Elementary";
    if (complexityRatio > 15) readingLevel = "College/Academic";
    else if (complexityRatio > 10) readingLevel = "High School";
    else if (complexityRatio > 5) readingLevel = "Middle School";

    // Extract Lexical Density (percentage of unique words compared to total words)
    const uniqueWordsCount = Object.keys(frequency).length;
    const lexicalDensity = wordCount > 0 ? ((uniqueWordsCount / wordCount) * 100).toFixed(1) + "%" : "0%";

    // Estimated Speaking Time (average adult speaks ~130 words per min)
    const speakingTimeMinutes = Math.ceil(wordCount / 130);

    // AI-Style Extractive Summarization: Find the most "important" sentence 
    // by ranking sentences based on how many "top keywords" they contain.
    let bestSummarySentence = cleanText.substring(0, 150) + "..."; // fallback
    if (topWords.length > 0 && sentences.length > 0) {
      let highestScore = 0;
      sentences.forEach(sentence => {
        let score = 0;
        const sentenceLower = sentence.toLowerCase();
        topWords.forEach(tw => {
          if (sentenceLower.includes(tw.word)) {
            score += tw.count; // weighted by frequency
          }
        });
        // Favor slightly longer sentences for context, but not huge run-on sentences
        if (score > highestScore && sentence.length > 40 && sentence.length < 250) {
          highestScore = score;
          bestSummarySentence = sentence.trim() + "!";
        }
      });
    }

    return {
      url,
      message: "Text successfully analyzed",
      metrics: {
        charCount,
        wordCount,
        sentenceCount,
        avgWordsPerSentence,
        readingLevel,
        sentiment,
        lexicalDensity,
        readingTime: `${readingTimeMinutes} min`,
        speakingTime: `${speakingTimeMinutes} min`
      },
      topWords,
      automatedSummary: bestSummarySentence,
      snippet: cleanText.substring(0, 100) + "...",
      fullText: cleanText
    };
  } catch (error) {
    throw new Error(`Failed to analyze text: ${error.message}`);
  }
};
