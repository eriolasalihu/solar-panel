import { Module } from '@nestjs/common';
import { CleanupUploadsInterceptor } from '../projects/cleanup-uploads.interceptor';
import { ProjectFilesStorage } from '../projects/project-files.storage';
import { UrlSigner } from './url-signer';

// The uploads folder (content checks, moves, deletes) and signed links,
// shared by the Projects workspace, the engineer and the product photos.
@Module({
  providers: [ProjectFilesStorage, CleanupUploadsInterceptor, UrlSigner],
  exports: [ProjectFilesStorage, CleanupUploadsInterceptor, UrlSigner],
})
export class UploadsModule {}
