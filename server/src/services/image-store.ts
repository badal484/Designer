import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** Where wardrobe photos live. Swap the implementation (e.g. S3, Cloudinary) without touching routes. */
export interface ImageStore {
  /** Saves the bytes and returns an opaque key for later reads. */
  save(ownerId: string, bytes: Buffer, extension: string): Promise<string>;
  read(key: string): Promise<Buffer>;
  /** Deleting a missing image is not an error. */
  remove(key: string): Promise<void>;
}

/** Stores photos on the local disk. Fine for development and a single server. */
export class DiskImageStore implements ImageStore {
  private readonly root: string;

  constructor(root: string) {
    this.root = path.resolve(root);
  }

  async save(ownerId: string, bytes: Buffer, extension: string): Promise<string> {
    if (!/^[a-f0-9]{24}$/i.test(ownerId)) throw new Error('Invalid owner id.');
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

  // Keys come from our database, but check anyway that one can never point outside the store.
  private resolve(key: string): string {
    const file = path.resolve(this.root, key);
    if (!file.startsWith(this.root + path.sep)) throw new Error('Invalid image key.');
    return file;
  }
}
