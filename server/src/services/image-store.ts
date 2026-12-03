import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import ImageKit from 'imagekit';
import mongoose from 'mongoose';

/** Where wardrobe photos live. Swap the implementation (e.g. S3, Cloudinary) without touching routes. */
export interface ImageStore {
  /** Saves the bytes and returns an opaque key for later reads. */
  save(ownerId: string, bytes: Buffer, extension: string): Promise<string>;
  read(key: string): Promise<Buffer>;
  /** Deleting a missing image is not an error. */
  remove(key: string): Promise<void>;
  /** Deletes every image of one owner (account deletion). */
  removeAllForOwner(ownerId: string): Promise<void>;
}

const assertOwnerId = (ownerId: string) => {
  if (!/^[a-f0-9]{24}$/i.test(ownerId)) throw new Error('Invalid owner id.');
};

/** Stores photos on the local disk. Fine for development and a single server. */
export class DiskImageStore implements ImageStore {
  private readonly root: string;

  constructor(root: string) {
    this.root = path.resolve(root);
  }

  async save(ownerId: string, bytes: Buffer, extension: string): Promise<string> {
    assertOwnerId(ownerId);
    if (!/^[a-z0-9]{2,5}$/.test(extension)) throw new Error('Invalid extension.');
    const key = `${ownerId}/${randomUUID()}.${extension}`;
    const file = this.resolve(key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, bytes);
    return key;
  }

  read(key: string): Promise<Buffer> {
    return readFile(this.resolve(key));
  }

  async remove(key: string): Promise<void> {
    await rm(this.resolve(key), { force: true });
  }

  async removeAllForOwner(ownerId: string): Promise<void> {
    assertOwnerId(ownerId);
    await rm(this.resolve(ownerId), { recursive: true, force: true });
  }

  // Keys come from our database, but check anyway that one can never point outside the store.
  private resolve(key: string): string {
    const file = path.resolve(this.root, key);
    if (!file.startsWith(this.root + path.sep)) throw new Error('Invalid image key.');
    return file;
  }
}

/**
 * Stores photos inside MongoDB with GridFS. Works on hosts without a
 * persistent disk (Vercel, Render's free tier) and needs no extra service.
 */
export class GridFsImageStore implements ImageStore {
  private bucket() {
    const db = mongoose.connection.db;
    if (!db) throw new Error('MongoDB is not connected.');
    return new mongoose.mongo.GridFSBucket(db, { bucketName: 'images' });
  }

  async save(ownerId: string, bytes: Buffer, extension: string): Promise<string> {
    assertOwnerId(ownerId);
    const upload = this.bucket().openUploadStream(`${randomUUID()}.${extension}`, { metadata: { owner: ownerId } });
    await new Promise<void>((resolve, reject) => {
      upload.once('finish', () => resolve());
      upload.once('error', reject);
      upload.end(bytes);
    });
    return String(upload.id);
  }

  async read(key: string): Promise<Buffer> {
    const chunks: Buffer[] = [];
    for await (const chunk of this.bucket().openDownloadStream(this.idOf(key))) chunks.push(chunk as Buffer);
    return Buffer.concat(chunks);
  }

  async remove(key: string): Promise<void> {
    try {
      await this.bucket().delete(this.idOf(key));
    } catch (err) {
      if (!/FileNotFound|not found/i.test(String((err as Error).message))) throw err;
    }
  }

  async removeAllForOwner(ownerId: string): Promise<void> {
    assertOwnerId(ownerId);
    const bucket = this.bucket();
    const files = await bucket.find({ 'metadata.owner': ownerId }, { projection: { _id: 1 } }).toArray();
    await Promise.all(files.map((file) => bucket.delete(file._id)));
  }

  private idOf(key: string) {
    if (!/^[a-f0-9]{24}$/i.test(key)) throw new Error('Invalid image key.');
    return new mongoose.Types.ObjectId(key);
  }
}

export interface ImageKitConfig {
  publicKey: string;
  privateKey: string;
  urlEndpoint: string;
}

/** Stores photos in ImageKit. Works on serverless/ephemeral hosts (Render, Vercel). */
export class ImageKitImageStore implements ImageStore {
  private readonly client: ImageKit;

  constructor(config: ImageKitConfig) {
    this.client = new ImageKit(config);
  }

  async save(ownerId: string, bytes: Buffer, extension: string): Promise<string> {
    assertOwnerId(ownerId);
    if (!/^[a-z0-9]{2,5}$/.test(extension)) throw new Error('Invalid extension.');
    const result = await this.client.upload({
      file: bytes,
      fileName: `${randomUUID()}.${extension}`,
      folder: `/styloom/${ownerId}`,
      useUniqueFileName: false,
    });
    return result.filePath;
  }

  async read(key: string): Promise<Buffer> {
    const url = this.client.url({ path: key });
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Could not read stored image (HTTP ${response.status}).`);
    return Buffer.from(await response.arrayBuffer());
  }

  async remove(key: string): Promise<void> {
    const files = await this.client.listFiles({
      path: path.posix.dirname(key),
      name: path.posix.basename(key),
      limit: 1,
    });
    const file = files[0];
    if (file && 'fileId' in file) {
      await this.client.deleteFile(file.fileId);
    }
  }

  async removeAllForOwner(ownerId: string): Promise<void> {
    assertOwnerId(ownerId);
    try {
      await this.client.deleteFolder(`/styloom/${ownerId}`);
    } catch {
      // Folder may not exist if the user never uploaded any photos.
    }
  }
}
