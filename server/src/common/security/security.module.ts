import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CryptoService } from './crypto.service';

@Global()
@Module({
  providers: [
    {
      provide: CryptoService,
      useFactory: (config: ConfigService) =>
        new CryptoService(
          config.getOrThrow<string>('security.encryptionKey'),
          config.getOrThrow<string>('security.hashSecret'),
        ),
      inject: [ConfigService],
    },
  ],
  exports: [CryptoService],
})
export class SecurityModule {}
