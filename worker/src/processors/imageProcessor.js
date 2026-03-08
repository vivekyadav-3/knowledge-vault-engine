import axios from 'axios';
import sharp from 'sharp';
import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';

export const resizeImageProcessor = async (data) => {
  const { url } = data;
  if (!url) throw new Error("URL is missing for resize_image job");

  try {
    let buffer;
    
    // 1. Download the image into memory or parse base64
    if (url.startsWith('data:image')) {
      const base64Data = url.split(',')[1];
      if (!base64Data) throw new Error("Invalid base64 data URI string");
      buffer = Buffer.from(base64Data, 'base64');
    } else {
      const response = await axios.get(url, { 
        responseType: 'arraybuffer',
        headers: { "User-Agent": "Mozilla/5.0 (TaskFlow Bot v1.0)" }
      });
      buffer = Buffer.from(response.data, 'binary');
    }

    // 2. Resize the image to a max of 300x300 pixels
    const resizedBuffer = await sharp(buffer)
      .resize(300, 300, { fit: 'inside' })
      .jpeg({ quality: 80 })
      .toBuffer();

    // 3. Ensure the 'downloads' folder exists in the worker directory
    const downloadsDir = path.join(process.cwd(), 'downloads');
    if (!existsSync(downloadsDir)) {
      await fs.mkdir(downloadsDir);
    }

    // 4. Save the file to the disk
    const fileName = `resized_${Date.now()}.jpg`;
    const filePath = path.join(downloadsDir, fileName);
    await fs.writeFile(filePath, resizedBuffer);

    // 5. Get the metadata of the new newly resized image
    const metadata = await sharp(resizedBuffer).metadata();

    return {
      message: 'Image successfully resized',
      savedTo: `worker/downloads/${fileName}`,
      format: metadata.format,
      newWidth: metadata.width,
      newHeight: metadata.height,
      sizeBytes: metadata.size
    };
  } catch (error) {
    throw new Error(`Failed to process image: ${error.message}`);
  }
};
