import axios from 'axios';
import sharp from 'sharp';
import puppeteer from 'puppeteer';
import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';

export const thumbnailProcessor = async (data) => {
  const { url } = data;
  if (!url) throw new Error("URL is missing for generate_thumbnail job");

  try {
    let buffer;
    let contentType = '';

    // 1. Download the image into memory or parse base64
    if (url.startsWith('data:image')) {
      const base64Data = url.split(',')[1];
      if (!base64Data) throw new Error("Invalid base64 data URI string");
      buffer = Buffer.from(base64Data, 'base64');
      contentType = url.split(';')[0].substring(5); // get the mime type e.g. "image/svg+xml"
    } else {
      let response;
      let htmlText = '';
      try {
        response = await axios.get(url, { 
          responseType: 'arraybuffer',
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 TaskFlow Bot v1.0" }
        });
        contentType = response.headers['content-type'] || '';
        
        if (contentType.includes('text/html')) {
          htmlText = Buffer.from(response.data, 'binary').toString('utf-8');
        } else {
          buffer = Buffer.from(response.data, 'binary');
        }
      } catch (err) {
        console.log(`Axios failed for thumbnail on ${url}, trying puppeteer...`);
        const browser = await puppeteer.launch({
          headless: "new",
          args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
        try {
          const page = await browser.newPage();
          await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
          await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
          htmlText = await page.content();
          contentType = 'text/html';
        } finally {
          await browser.close();
        }
      }

      if (contentType.includes('text/html')) {
        const ogImageUrl = htmlText.match(/<meta\s+(?:property|name)="og:image"\s+content="([^"]+)"/i)?.[1] || 
                           htmlText.match(/<meta\s+(?:property|name)="twitter:image"\s+content="([^"]+)"/i)?.[1];
                           
        if (!ogImageUrl) {
          throw new Error("Provided URL is a webpage, and no thumbnail image could be found in its meta tags.");
        }

        // Fetch the actual image we just found
        response = await axios.get(ogImageUrl, { 
          responseType: 'arraybuffer',
          headers: { "User-Agent": "Mozilla/5.0 (TaskFlow Bot v1.0)" }
        });
        contentType = response.headers['content-type'] || '';
        buffer = Buffer.from(response.data, 'binary');
      }
    }

    // 2. Check if it's an SVG (Sharp requires correct density set BEFORE processing SVGs)
    if (contentType.includes('image/svg+xml')) {
        // SVG vectors need to be explicitly rasterized into PNG first so entropy algorithms work
        buffer = await sharp(buffer, { density: 300 }).png().toBuffer();
    }

    // 3. Generate a perfectly square 100x100 thumbnail using smart cropping
    // 'cover' ensures the box is filled, and 'sharp.strategy.entropy' intelligently
    // crops around the most "interesting" part of the photo (like a face) instead of just the center!
    const thumbnailBuffer = await sharp(buffer)
      .resize(100, 100, { 
        fit: 'cover',
        position: 'entropy'
      })
      .webp({ quality: 80 }) // Converting to WebP for massive reduction in sizes
      .toBuffer();

    // 3. Ensure the 'downloads' folder exists
    const downloadsDir = path.join(process.cwd(), 'downloads');
    if (!existsSync(downloadsDir)) {
      await fs.mkdir(downloadsDir);
    }

    // 4. Save the file
    const fileName = `thumb_${Date.now()}.webp`;
    const filePath = path.join(downloadsDir, fileName);
    await fs.writeFile(filePath, thumbnailBuffer);

    // 5. Get the metadata of the new thumbnail
    const metadata = await sharp(thumbnailBuffer).metadata();
    
    // 6. Extract Dominant Color for Skeleton Loaders
    const stats = await sharp(thumbnailBuffer).stats();
    const dominantColor = stats.dominant 
      ? `#${stats.dominant.r.toString(16).padStart(2, '0')}${stats.dominant.g.toString(16).padStart(2, '0')}${stats.dominant.b.toString(16).padStart(2, '0')}`
      : '#000000';

    // 7. Generate a tiny, microscopic 10x10 blurred Base64 placeholder mapping 
    // This is perfect for Next.js <Image blurDataURL={...} />
    const tinyPlaceholderBuffer = await sharp(buffer)
      .resize(10, 10, { fit: 'cover', position: 'entropy' })
      .webp({ quality: 20 })
      .toBuffer();
    const tinyBase64 = `data:image/webp;base64,${tinyPlaceholderBuffer.toString('base64')}`;

    return {
      url,
      message: 'Thumbnail successfully generated',
      savedTo: `worker/downloads/${fileName}`,
      format: metadata.format,
      dimensions: `${metadata.width}x${metadata.height}`,
      dominantColor,
      sizeBytes: metadata.size,
      smartCrop: true,
      blurPlaceholder: tinyBase64
    };
  } catch (error) {
    throw new Error(`Failed to generate thumbnail: ${error.message}`);
  }
};
