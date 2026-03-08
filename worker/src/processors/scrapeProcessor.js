import puppeteer from 'puppeteer';

export const scrapeProcessor = async (data) => {
  const { url } = data;
  if (!url) throw new Error("URL is missing for scrape job");

  let browser;
  try {
    // Launch a headless Chromium browser
    browser = await puppeteer.launch({
      headless: "new",
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();
    
    // Set a realistic user agent to avoid being blocked by Cloudflare/WAF
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
    
    // Go to the URL and wait until the network is idle (JavaScript has finished loading)
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });

    // Evaluate the page content directly inside the browser context
    const scrapedData = await page.evaluate(() => {
      const title = document.querySelector("title")?.textContent || "";
      const description = document.querySelector('meta[name="description"]')?.getAttribute("content") || "";
      
      const allLinks = Array.from(document.querySelectorAll("a"));
      const totalLinksCount = allLinks.length;

      const extractedSampleLinks = allLinks
        .map(a => ({
          text: (a.textContent || '').replace(/\s+/g, ' ').trim(),
          href: a.getAttribute("href")
        }))
        .filter(link => link.href && link.href.startsWith("http"))
        .slice(0, 10);

      return {
        title: title.trim(),
        description: description.trim(),
        totalLinksFound: totalLinksCount,
        extractedSampleLinks
      };
    });

    return {
      url,
      ...scrapedData
    };
  } catch (error) {
    throw new Error(`Failed to scrape: ${error.message}`);
  } finally {
    if (browser) {
      await browser.close();
    }
  }
};
