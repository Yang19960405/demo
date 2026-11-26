import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { APP_CONFIG } from '../../config.js';
import type { AppConfig } from '../../config.js';
import { AuthError } from '../auth/error.js';
import { createHash } from 'node:crypto';
import { DocumentService, versionCheck } from './service.js';
export interface IncomingFile { originalname: string; mimetype: string; buffer: Buffer; size: number }
@Injectable()
export class DocumentFiles {
  constructor(@Inject(DocumentService) private readonly documents: DocumentService, @Inject(APP_CONFIG) private readonly config: AppConfig) {}
  async upload(token: string, org: string, store: string, id: string, requestId: string, version: number, file: IncomingFile | undefined) {
    if (!file?.buffer.length || file.buffer.length > 5 * 1024 * 1024) throw new AuthError('FILE_INVALID', 422, '请上传5MB以内的图片或PDF票据');
    const b = file.buffer;
    const mime = b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? 'image/png' : b[0] === 255 && b[1] === 216 && b[2] === 255 ? 'image/jpeg' : b.subarray(0, 5).toString() === '%PDF-' ? 'application/pdf' : null;
    if (!mime || mime !== file.mimetype) throw new AuthError('FILE_INVALID', 422, '票据格式不正确，请选择PNG、JPG或PDF');
    let originalName = file.originalname;
    // Busboy decodes multipart filename bytes as latin1 by default. Preserve names
    // already decoded by a client, and only repair valid UTF-8 byte sequences.
    if ([...originalName].every(char => char.charCodeAt(0) <= 255)) {
      const decoded = Buffer.from(originalName, 'latin1').toString('utf8');
      if (!decoded.includes('\uFFFD')) originalName = decoded;
    }
    const name = [...originalName.replace(/[\x00-\x1f\x7f/\\]/g, '')].slice(0, 120).join('') || '票据';
    const hash = createHash('sha256').update(b).digest('hex'); let written: string | null = null;
    try {
      return await this.documents.access.withStoreAccess(token, org, store, 'record', async (tx, scope) => {
        await this.documents.lockStore(tx, scope);
        const replay = await this.documents.replay(tx, scope, requestId, 'FILE', { version, name, hash }, id);
        if (replay.row) return this.documents.record(tx, replay.row);
        const before = await this.documents.row(tx, scope, id); this.documents.assertEditable(before, scope); versionCheck(before, version);
        await this.documents.period(tx, scope, [before.businessDate?.toISOString().slice(0, 10) ?? null]);
        if (await tx.privateAttachment.count({ where: { ...scope.filter, documentId: id } }) >= 20) throw new AuthError('FILE_INVALID', 422, '一张单据最多20个票据文件');
        await mkdir(this.config.fileStorageRoot, { recursive: true, mode: 0o700 });
        const objectKey = randomUUID(); written = join(this.config.fileStorageRoot, objectKey);
        await writeFile(written, b, { flag: 'wx', mode: 0o600 });
        await tx.privateAttachment.create({ data: { id: randomUUID(), ...scope.filter, documentId: id, objectKey, name, mime, bytes: b.length, sha256: hash } });
        const after = await tx.document.update({ where: { id }, data: { version: { increment: 1 } } });
        await this.documents.command(tx, scope, after, requestId, 'FILE', replay.hash); await this.documents.audit(tx, scope, before, after, 'FILE');
        return this.documents.record(tx, after);
      });
    } catch (error) { if (written) await unlink(written).catch(() => {}); throw error; }
  }
  download(token: string, org: string, store: string, id: string, fileId: string) {
    return this.documents.access.withStoreAccess(token, org, store, 'view', async (tx, scope) => {
      await this.documents.row(tx, scope, id);
      const file = await tx.privateAttachment.findFirst({ where: { ...scope.filter, documentId: id, id: fileId } });
      if (!file) throw new AuthError('RESOURCE_NOT_FOUND', 404, '没有找到这张票据');
      let bytes: Buffer;
      try { bytes = await readFile(join(this.config.fileStorageRoot, file.objectKey)); }
      catch { throw new AuthError('DEPENDENCY_UNAVAILABLE', 503, '票据暂时无法读取，请稍后重试'); }
      if (createHash('sha256').update(bytes).digest('hex') !== file.sha256) throw new AuthError('DEPENDENCY_UNAVAILABLE', 503, '票据校验未通过，请联系负责人');
      return { name: file.name, mime: file.mime, bytes };
    });
  }
}
