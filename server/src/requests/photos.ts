import { randomUUID } from 'node:crypto';
import { rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { RequestHandler } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { languageOf, requestText, type RequestText } from './text.ts';

const MAX_PHOTOS = 5;
const MAX_PHOTO_MB = 10;
const MAX_SIDE = 2000;

// Refuse to open anything but these formats, whatever the file claims to be.
sharp.block({ operation: ['VipsForeignLoad'] });
sharp.unblock({
  operation: [
    'VipsForeignLoadJpegBuffer',
    'VipsForeignLoadPngBuffer',
    'VipsForeignLoadWebpBuffer',
  ],
});

const upload = multer({
  storage: multer.memoryStorage(),
  defParamCharset: 'utf8',
  limits: {
    files: MAX_PHOTOS,
    fileSize: MAX_PHOTO_MB * 1024 * 1024,
    fields: 20,
    fieldSize: 20 * 1024,
  },
}).array('photos', MAX_PHOTOS);

const uploadError = (err: multer.MulterError, text: RequestText) => {
  switch (err.code) {
    case 'LIMIT_FILE_SIZE':
      return { photos: text.photoTooLarge(MAX_PHOTO_MB) };
    case 'LIMIT_FILE_COUNT':
    case 'LIMIT_UNEXPECTED_FILE':
      return { photos: text.tooManyPhotos(MAX_PHOTOS) };
    default:
      return { form: text.unreadable };
  }
};

export const receivePhotos: RequestHandler = (req, res, next) => {
  upload(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      res.status(400).json({ errors: uploadError(err, requestText[languageOf(res)]) });
    } else next(err);
  });
};

export class UnreadablePhotoError extends Error {
  originalName: string;

  constructor(originalName: string) {
    super('Unreadable photo');
    this.originalName = originalName;
  }
}

export type ProcessedPhoto = { filename: string; originalName: string; data: Buffer };

// Large photos need a lot of memory, so customers take turns.
let lastTurn: Promise<unknown> = Promise.resolve();
export function processPhotos(files: Express.Multer.File[]) {
  const turn = lastTurn.then(() => processAll(files));
  lastTurn = turn.catch(() => {});
  return turn;
}

// Re-encoding shrinks the photo and drops hidden details such as GPS location.
async function processAll(files: Express.Multer.File[]) {
  const photos: ProcessedPhoto[] = [];
  for (const file of files) {
    const originalName = file.originalname.replaceAll('\0', '').slice(0, 200);
    try {
      const data = await sharp(file.buffer, { limitInputPixels: 100_000_000 })
        .autoOrient()
        .resize(MAX_SIDE, MAX_SIDE, { fit: 'inside', withoutEnlargement: true })
        .flatten({ background: '#ffffff' })
        .jpeg({ quality: 82 })
        .toBuffer();
      photos.push({ filename: `${randomUUID()}.jpg`, originalName, data });
    } catch {
      throw new UnreadablePhotoError(originalName);
    }
  }
  return photos;
}

export const deletePhotos = (dir: string, photos: ProcessedPhoto[]) =>
  Promise.all(photos.map(({ filename }) => rm(join(dir, filename), { force: true })));

export const savePhotos = async (dir: string, photos: ProcessedPhoto[]) => {
  for (const { filename, data } of photos) {
    await writeFile(join(dir, filename), data, { flag: 'wx' });
  }
};
